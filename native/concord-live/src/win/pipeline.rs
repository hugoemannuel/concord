//! A thread da live: captura → conversão na placa → WebRTC, no fps do degrau.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use livekit::webrtc::prelude::{VideoFrame, VideoResolution, VideoRotation};
use livekit::webrtc::video_frame::native::{DmaBufPixelFormat, NativeBuffer};
use livekit::webrtc::video_source::native::NativeVideoSource;
use tokio::sync::mpsc::UnboundedSender;
use windows::core::Result;
use windows::Win32::Graphics::Gdi::HMONITOR;
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};

use super::capture::{Capture, Captured};
use super::convert::{Converter, Input};
use super::frame::{new_slot, Frame, FramePool};
use super::gpu::Gpu;
use super::pace::Pacer;
use super::preview::Preview;
use super::resize::Resize;
use super::target::{hdr_white, Target, DEFAULT_SDR_WHITE};
use crate::protocol::{Event, Quality};
use crate::size::{fit, frame_interval};

/// Com a tela parada, o último quadro se repete neste ritmo: quem entra vê logo
/// e a imagem termina de ficar nítida.
const REPEAT_EVERY: Duration = Duration::from_millis(100);
/// De quanto em quanto tempo olha se a janela foi minimizada ou fechada.
const LOOK_EVERY: Duration = Duration::from_millis(250);
/// E se o monitor dela entrou em HDR ou saiu dele (perguntar custa mais).
const COLORS_EVERY: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CaptureEvent {
    /// Primeiro quadro (tamanho original da fonte).
    Started { width: u32, height: u32 },
    Minimized(bool),
    /// A janela fechou ou o monitor foi desligado.
    Closed,
    Failed(String),
    /// O encoder ou a placa parou.
    Broken(String),
}

/// O que a sessão muda com a captura no ar.
pub struct Controls {
    quality: Mutex<Quality>,
    /// A faixa publicada; vazia até publicar.
    pub sink: Mutex<Option<NativeVideoSource>>,
    pub preview: AtomicBool,
    stop: AtomicBool,
}

impl Controls {
    pub fn new(quality: Quality, preview: bool) -> Arc<Self> {
        Arc::new(Self {
            quality: Mutex::new(quality),
            sink: Mutex::new(None),
            preview: AtomicBool::new(preview),
            stop: AtomicBool::new(false),
        })
    }

    pub fn quality(&self) -> Quality {
        *self.quality.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn set_quality(&self, quality: Quality) {
        *self.quality.lock().unwrap_or_else(|e| e.into_inner()) = quality;
    }

    fn sink(&self) -> Option<NativeVideoSource> {
        self.sink.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }
}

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
fn now() -> Duration {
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
        if capture.wait(self.patience()) {
            self.drain(capture)?;
        } else {
            self.idle()?;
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

    fn drain(&mut self, capture: &mut Capture) -> Result<()> {
        self.pacer.set_fps(self.controls.quality().fps);
        while let Some(captured) = capture.next(&self.gpu)? {
            if self.latest.is_none() {
                let (width, height) = captured.size;
                let _ = self.events.send(CaptureEvent::Started { width, height });
            }
            let at = captured.at;
            self.latest = Some(Latest { captured, sent: false, previewed: false });
            if self.pacer.accept(at) {
                self.publish(at)?;
                self.show_preview(at)?;
            }
        }
        Ok(())
    }

    /// Nada novo na tela.
    fn idle(&mut self) -> Result<()> {
        let now = now();
        self.show_preview(now)?;
        let Some(size) = self.size(now) else { return Ok(()) };
        let sent = self.latest.as_ref().is_some_and(|latest| latest.sent);
        let (fits, quiet) = match &self.last {
            Some((frame, at)) => ((frame.width, frame.height) == size, now.saturating_sub(*at)),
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
                self.pacer.accept(now);
                self.publish(now)?;
            }
        }
        Ok(())
    }

    /// O tamanho do vídeo agora.
    fn size(&mut self, now: Duration) -> Option<(u32, u32)> {
        let source = self.resize.update(self.latest.as_ref()?.captured.size, now);
        let quality = self.controls.quality();
        Some(fit(source, (quality.width, quality.height)))
    }

    fn input(&self, captured: &Captured) -> Input {
        let hdr_white = captured.hdr.then_some(self.colors.white);
        Input { width: captured.size.0, height: captured.size.1, hdr_white }
    }

    /// Converte o quadro mais novo e o entrega.
    fn publish(&mut self, at: Duration) -> Result<()> {
        let (Some(size), Some(latest)) = (self.size(at), &self.latest) else { return Ok(()) };
        // Todas as texturas ocupadas: o encoder está atrasado; este espera (idle).
        let Some(frame) = self.pool.take(&self.gpu, size.0, size.1)? else { return Ok(()) };
        let input = self.input(&latest.captured);
        self.converter.draw_nv12(&self.gpu, &latest.captured.view, input, &frame)?;
        unsafe { self.gpu.context().Flush() };
        self.send(frame, at);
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
