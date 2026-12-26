//! A thread da live: captura → conversão na placa → WebRTC, no fps do degrau.

use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::thread::JoinHandle;
use std::time::Duration;

use livekit::webrtc::prelude::{VideoFrame, VideoResolution, VideoRotation};
use livekit::webrtc::video_frame::native::{DmaBufPixelFormat, NativeBuffer};
use tokio::sync::mpsc::UnboundedSender;
use windows::core::Result;
use windows::Win32::Graphics::Gdi::HMONITOR;
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};

use super::capture::{Capture, Captured};
use super::controls::{CaptureEvent, Controls};
use super::convert::{Converter, Input};
use super::frame::{new_slot, Frame, FramePool};
use super::freeze;
use super::gpu::Gpu;
use super::meter::METER;
use super::pace::Pacer;
use super::preview::Preview;
use super::resize::Resize;
use super::target::{hdr_white, Target, DEFAULT_SDR_WHITE};
use crate::protocol::Event;
use crate::size::{frame_interval, video};

/// Com a tela parada, o último quadro se repete neste ritmo: quem entra vê logo
/// e a imagem termina de ficar nítida.
const REPEAT_EVERY: Duration = Duration::from_millis(100);
/// De quanto em quanto tempo olha se a janela foi minimizada ou fechada.
const LOOK_EVERY: Duration = Duration::from_millis(250);
/// E se o monitor dela entrou em HDR ou saiu dele (perguntar custa mais).
const COLORS_EVERY: Duration = Duration::from_secs(2);

pub struct Pipeline {
    controls: Arc<Controls>,
    thread: Option<JoinHandle<()>>,
    /// O tamanho da fonte ao começar.
    pub size: (u32, u32),
}

impl Drop for Pipeline {
    fn drop(&mut self) {
        self.controls.stop.store(true, Ordering::Relaxed);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

/// O relógio dos quadros capturados (o do sistema, desde que o computador ligou).
pub fn now() -> Duration {
    let (mut count, mut frequency) = (0i64, 1i64);
    unsafe {
        let _ = QueryPerformanceCounter(&mut count);
        let _ = QueryPerformanceFrequency(&mut frequency);
    }
    Duration::from_nanos((count as u128 * 1_000_000_000 / frequency.max(1) as u128) as u64)
}

impl Pipeline {
    pub fn start(
        gpu: Arc<Gpu>,
        target: Target,
        border: bool,
        controls: Arc<Controls>,
        events: UnboundedSender<CaptureEvent>,
        emit: Arc<dyn Fn(Event) + Send + Sync>,
    ) -> std::result::Result<Self, String> {
        let monitor = target.monitor();
        let white = hdr_white(monitor);
        let capture = Capture::start(&gpu, target, border, white.is_some()).map_err(|e| e.to_string())?;
        let size = capture.size();
        let worker = Worker {
            converter: Converter::new(&gpu).map_err(|e| e.to_string())?,
            preview: Preview::new(emit).map_err(|e| e.to_string())?,
            pool: FramePool::default(),
            pacer: Pacer::new(controls.quality().fps),
            resize: Resize::new(size),
            told: None,
            latest: None,
            last: None,
            last_at: None,
            previewing: false,
            minimized: false,
            looked: now(),
            seen: now(),
            colors: Colors { monitor: Handle(monitor), white: white.unwrap_or(DEFAULT_SDR_WHITE), checked: now() },
            controls: controls.clone(),
            gpu,
            target,
            events,
        };
        let thread = std::thread::Builder::new()
            .name("captura".into())
            .spawn(move || worker.run(capture))
            .map_err(|e| e.to_string())?;
        Ok(Self { controls, thread: Some(thread), size })
    }
}

/// O quadro mais novo da fonte. Fica guardado: com a tela parada, é dele que saem o
/// último estado dela, a troca de tamanho e a prévia ligada depois.
struct Latest {
    captured: Captured,
    /// Já foi para a live? Pode ter chegado antes da hora (pace.rs) ou com o encoder cheio.
    sent: bool,
    /// Já foi para a prévia?
    previewed: bool,
}

/// Com a tela parada, o que fazer com o quadro guardado.
#[derive(Debug, PartialEq)]
enum Still {
    Wait,
    Repeat,
    Redraw,
}

/// `sent`: ele já foi para a live? `fits`: o último envio está no tamanho de agora
/// (janela redimensionada, outro degrau)? `quiet`: há quanto tempo nada sai.
fn still(sent: bool, fits: bool, quiet: Duration) -> Still {
    match (sent && fits, quiet >= REPEAT_EVERY) {
        (false, _) => Still::Redraw,
        (true, true) => Still::Repeat,
        (true, false) => Still::Wait,
    }
}

/// O monitor da fonte e o branco do SDR nele, se está em HDR.
struct Colors {
    monitor: Handle,
    white: f32,
    checked: Duration,
}

#[derive(Clone, Copy, PartialEq)]
struct Handle(HMONITOR);
unsafe impl Send for Handle {}

struct Sizes {
    /// A janela ou a tela.
    source: (u32, u32),
    /// O vídeo que sai dela.
    video: (u32, u32),
}

struct Worker {
    gpu: Arc<Gpu>,
    target: Target,
    controls: Arc<Controls>,
    events: UnboundedSender<CaptureEvent>,
    converter: Converter,
    preview: Preview,
    pool: FramePool,
    pacer: Pacer,
    resize: Resize,
    /// O último tamanho da fonte avisado.
    told: Option<(u32, u32)>,
    latest: Option<Latest>,
    /// O último quadro enviado e quando.
    last: Option<(Arc<Frame>, Duration)>,
    last_at: Option<Duration>,
    previewing: bool,
    minimized: bool,
    looked: Duration,
    /// A última vez que a fonte existia.
    seen: Duration,
    colors: Colors,
}

impl Worker {
    fn run(mut self, mut capture: Capture) {
        super::thread::raise_priority();
        super::thread::keep_display_on();
        while !self.controls.stop.load(Ordering::Relaxed) {
            let end = match self.step(&mut capture) {
                Ok(false) => continue,
                Ok(true) => CaptureEvent::Closed,
                // Com a placa perdida, qualquer chamada falha: a culpa não é da fonte.
                Err(error) if self.gpu.lost().is_some() => CaptureEvent::Broken(error.to_string()),
                Err(error) => CaptureEvent::Failed(error.to_string()),
            };
            let _ = self.events.send(end);
            return;
        }
    }

    /// `true` = a fonte não existe mais.
    fn step(&mut self, capture: &mut Capture) -> Result<bool> {
        if !capture.wait(self.patience()) {
            self.idle()?;
            return self.look(capture);
        }
        // Com a placa cheia, um jogo rápido manda quadros sem dar folga: entre um e outro,
        // olha também se a fonte acabou ou se pediram para parar.
        while self.take(capture)? && !self.controls.stop.load(Ordering::Relaxed) {
            if self.look(capture)? {
                return Ok(true);
            }
        }
        self.look(capture)
    }

    /// Quanto esperar por um quadro novo antes de usar o que já temos.
    fn patience(&self) -> Duration {
        match &self.latest {
            Some(latest) if !latest.sent => frame_interval(self.controls.quality().fps),
            _ => REPEAT_EVERY / 2,
        }
    }

    /// O próximo quadro da fila; `false` = ela acabou.
    fn take(&mut self, capture: &mut Capture) -> Result<bool> {
        let _call = freeze::call();
        let Some(captured) = capture.next(&self.gpu)? else { return Ok(false) };
        let at = captured.at;
        METER.captured.add(now().saturating_sub(at));
        self.latest = Some(Latest { captured, sent: false, previewed: false });
        self.pacer.set_fps(self.controls.quality().fps);
        if let Some(due) = self.pacer.accept(at) {
            self.publish(at, due)?;
            self.show_preview(at)?;
        }
        Ok(true)
    }

    /// Nada novo na tela.
    fn idle(&mut self) -> Result<()> {
        let _call = freeze::call();
        let now = now();
        self.show_preview(now)?;
        let Some(Sizes { video, .. }) = self.measure(now) else { return Ok(()) };
        let sent = self.latest.as_ref().is_some_and(|latest| latest.sent);
        let (fits, quiet) = match &self.last {
            Some((frame, at)) => ((frame.width, frame.height) == video, now.saturating_sub(*at)),
            None => (false, Duration::ZERO),
        };
        match still(sent, fits, quiet) {
            Still::Wait => {}
            // Minimizada, a janela não tem imagem nova: quem assiste segue vendo a última.
            Still::Repeat => {
                if let Some((frame, _)) = self.last.take() {
                    self.send(frame, now);
                }
            }
            Still::Redraw => {
                let due = self.pacer.accept(now).unwrap_or(now);
                self.publish(now, due)?;
            }
        }
        Ok(())
    }

    fn measure(&mut self, now: Duration) -> Option<Sizes> {
        let source = self.resize.update(self.latest.as_ref()?.captured.size, now);
        let quality = self.controls.quality();
        Some(Sizes { source, video: video(source, (quality.width, quality.height)) })
    }

    fn input(&self, captured: &Captured) -> Input {
        let hdr_white = captured.hdr.then_some(self.colors.white);
        Input { width: captured.size.0, height: captured.size.1, hdr_white }
    }

    /// Converte o quadro mais novo, que apareceu em `at`, e o entrega com a hora `due`.
    fn publish(&mut self, at: Duration, due: Duration) -> Result<()> {
        let Some(sizes) = self.measure(at) else { return Ok(()) };
        if self.told.replace(sizes.source) != Some(sizes.source) {
            let _ = self.events.send(CaptureEvent::Size(sizes.source));
        }
        let Some(latest) = &self.latest else { return Ok(()) };
        // Todas as texturas ocupadas: o encoder está atrasado; este espera (idle).
        let Some(frame) = self.pool.take(&self.gpu, sizes.video.0, sizes.video.1)? else {
            METER.busy.add();
            return Ok(());
        };
        let input = self.input(&latest.captured);
        let start = now();
        self.converter.draw_nv12(&self.gpu, &latest.captured.view, input, &frame)?;
        unsafe { self.gpu.context().Flush() };
        METER.converted.add(now().saturating_sub(start));
        self.send(frame, due);
        if let Some(latest) = &mut self.latest {
            latest.sent = true;
        }
        Ok(())
    }

    /// Entrega ao WebRTC (a textura volta quando ele e os encoders a soltarem).
    fn send(&mut self, frame: Arc<Frame>, at: Duration) {
        // Uma repetição pode ter saído com hora posterior à deste quadro: o WebRTC
        // descarta quem volta no tempo.
        let at = self.last_at.map_or(at, |last| at.max(last + Duration::from_millis(1)));
        self.last_at = Some(at);
        if let Some(sink) = self.controls.sink() {
            let resolution = VideoResolution { width: frame.width, height: frame.height };
            let buffer = NativeBuffer::from_dmabuf(new_slot(frame.clone()), resolution, DmaBufPixelFormat::NV12);
            let mut video = VideoFrame::new(VideoRotation::VideoRotation0, buffer);
            video.timestamp_us = at.as_micros() as i64;
            sink.capture_frame(&video);
        }
        self.last = Some((frame, at));
    }

    /// A prévia segue o quadro mais novo; ao ser ligada, começa por ele.
    fn show_preview(&mut self, now: Duration) -> Result<()> {
        self.preview.collect(&self.gpu)?;
        let on = self.controls.preview.load(Ordering::Relaxed);
        let was_on = std::mem::replace(&mut self.previewing, on);
        let turned_on = on && !was_on;
        let Some(latest) = &self.latest else { return Ok(()) };
        if !on || (latest.previewed && !turned_on) {
            return Ok(());
        }
        let input = self.input(&latest.captured);
        let shown = self.preview.update(&self.gpu, &mut self.converter, &latest.captured.view, input, now)?;
        if let Some(latest) = &mut self.latest {
            latest.previewed = shown;
        }
        Ok(())
    }

    /// Confere a fonte de tempos em tempos; `true` = ela não existe mais.
    fn look(&mut self, capture: &mut Capture) -> Result<bool> {
        let now = now();
        if now.saturating_sub(self.looked) < LOOK_EVERY {
            return Ok(false);
        }
        self.looked = now;
        let _call = freeze::call();
        // Com a tela parada, nenhuma outra chamada perceberia.
        if let Some(error) = self.gpu.lost() {
            return Err(error);
        }
        let minimized = self.target.minimized();
        if minimized != self.minimized {
            self.minimized = minimized;
            let _ = self.events.send(CaptureEvent::Minimized(minimized));
        }
        if self.target.gone() {
            return Ok(now.saturating_sub(self.seen) >= self.target.grace());
        }
        self.seen = now;
        self.follow_colors(capture, now)?;
        Ok(false)
    }

    /// A janela foi para outro monitor, ou o dele entrou em HDR (ou saiu).
    fn follow_colors(&mut self, capture: &mut Capture, now: Duration) -> Result<()> {
        let monitor = Handle(self.target.monitor());
        if monitor == self.colors.monitor && now.saturating_sub(self.colors.checked) < COLORS_EVERY {
            return Ok(());
        }
        let white = hdr_white(monitor.0);
        self.colors = Colors { monitor, white: white.unwrap_or(self.colors.white), checked: now };
        capture.set_hdr(white.is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Regressão: a animação que acabava num quadro fora da hora, e a janela parada que
    /// mudava de tamanho, deixavam a live no quadro anterior, borrada ou esticada.
    #[test]
    fn com_a_tela_parada_a_live_termina_no_quadro_e_no_tamanho_certos() {
        assert_eq!(still(false, true, Duration::ZERO), Still::Redraw);
        assert_eq!(still(true, false, REPEAT_EVERY), Still::Redraw);
        assert_eq!(still(true, true, REPEAT_EVERY), Still::Repeat);
        assert_eq!(still(true, true, REPEAT_EVERY / 2), Still::Wait);
    }
}
