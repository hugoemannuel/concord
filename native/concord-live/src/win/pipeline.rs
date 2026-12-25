//! A thread da live: captura → conversão na placa → WebRTC, no fps do degrau.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::Duration;

use livekit::webrtc::prelude::{VideoFrame, VideoResolution, VideoRotation};
use livekit::webrtc::video_frame::native::{DmaBufPixelFormat, NativeBuffer};
use livekit::webrtc::video_source::native::NativeVideoSource;
use tokio::sync::mpsc::UnboundedSender;
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};

use super::capture::{Capture, Captured, Wait};
use super::convert::{Converter, Input};
use super::frame::{new_slot, Frame, FramePool};
use super::gpu::Gpu;
use super::pace::Pacer;
use super::preview::Preview;
use super::resize::Resize;
use super::target::{hdr_white, Target};
use crate::protocol::{Event, Quality};
use crate::size::fit;

/// Com a tela parada, o último quadro se repete neste ritmo: quem entra vê logo
/// e a imagem termina de ficar nítida.
const REPEAT_EVERY: Duration = Duration::from_millis(100);
/// De quanto em quanto tempo olha se a janela foi minimizada ou fechada.
const LOOK_EVERY: Duration = Duration::from_millis(250);

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CaptureEvent {
    /// Primeiro quadro (tamanho original da fonte).
    Started { width: u32, height: u32 },
    Minimized(bool),
    /// A janela fechou ou o monitor foi desligado.
    Closed,
    Failed(String),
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
    ) -> Result<Self, String> {
        let hdr_white = hdr_white(&gpu.adapter, target.monitor());
        let capture = Capture::start(&gpu, target, border, hdr_white.is_some()).map_err(|e| e.to_string())?;
        let size = capture.size();
        let worker = Worker {
            converter: Converter::new(&gpu).map_err(|e| e.to_string())?,
            preview: Preview::new(emit).map_err(|e| e.to_string())?,
            pool: FramePool::default(),
            pacer: Pacer::new(controls.quality().fps),
            resize: Resize::new(size),
            last: None,
            last_at: None,
            started: false,
            minimized: false,
            looked: Duration::ZERO,
            controls: controls.clone(),
            gpu,
            target,
            hdr_white,
            events,
        };
        let thread = std::thread::Builder::new()
            .name("captura".into())
            .spawn(move || worker.run(capture))
            .map_err(|e| e.to_string())?;
        Ok(Self { controls, thread: Some(thread), size })
    }
}

struct Worker {
    gpu: Arc<Gpu>,
    target: Target,
    hdr_white: Option<f32>,
    controls: Arc<Controls>,
    events: UnboundedSender<CaptureEvent>,
    converter: Converter,
    preview: Preview,
    pool: FramePool,
    pacer: Pacer,
    resize: Resize,
    /// O último quadro enviado e quando.
    last: Option<(Arc<Frame>, Duration)>,
    last_at: Option<Duration>,
    started: bool,
    minimized: bool,
    looked: Duration,
}

impl Worker {
    fn run(mut self, mut capture: Capture) {
        super::thread::raise_priority();
        let end = loop {
            if self.controls.stop.load(Ordering::Relaxed) {
                return;
            }
            let step = match capture.wait(REPEAT_EVERY / 2) {
                Wait::Closed => break CaptureEvent::Closed,
                Wait::Frame => self.drain(&mut capture),
                Wait::Timeout => self.idle(),
            };
            if let Err(error) = step {
                break CaptureEvent::Failed(error.to_string());
            }
            if self.look() {
                break CaptureEvent::Closed;
            }
        };
        let _ = self.events.send(end);
    }

    fn drain(&mut self, capture: &mut Capture) -> windows::core::Result<()> {
        self.pacer.set_fps(self.controls.quality().fps);
        while let Some(captured) = capture.next(&self.gpu)? {
            if self.pacer.accept(captured.at) {
                self.process(&captured)?;
            }
        }
        Ok(())
    }

    fn process(&mut self, captured: &Captured) -> windows::core::Result<()> {
        if !self.started {
            self.started = true;
            let _ = self.events.send(CaptureEvent::Started { width: captured.size.0, height: captured.size.1 });
        }
        let input = Input { width: captured.size.0, height: captured.size.1, hdr_white: self.hdr_white };
        if self.controls.preview.load(Ordering::Relaxed) {
            self.preview.update(&self.gpu, &mut self.converter, &captured.view, input, captured.at)?;
        }
        let quality = self.controls.quality();
        let source = self.resize.update(captured.size, captured.at);
        let size = fit(source, (quality.width, quality.height));
        // Todas as texturas ocupadas: o encoder está atrasado, este quadro sobra.
        let Some(frame) = self.pool.take(&self.gpu, size.0, size.1)? else { return Ok(()) };
        self.converter.draw_nv12(&self.gpu, &captured.view, input, &frame)?;
        unsafe { self.gpu.context().Flush() };
        self.send(frame, captured.at);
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

    /// Nada novo na tela.
    fn idle(&mut self) -> windows::core::Result<()> {
        self.preview.collect(&self.gpu)?;
        let now = now();
        if let Some((frame, at)) = self.last.take() {
            // Minimizada, a janela não tem imagem nova: quem assiste segue vendo a última.
            if now.saturating_sub(at) >= REPEAT_EVERY {
                self.send(frame, now);
            } else {
                self.last = Some((frame, at));
            }
        }
        Ok(())
    }

    /// Confere a janela de tempos em tempos; `true` = ela não existe mais.
    fn look(&mut self) -> bool {
        let now = now();
        if now.saturating_sub(self.looked) < LOOK_EVERY {
            return false;
        }
        self.looked = now;
        let minimized = self.target.minimized();
        if minimized != self.minimized {
            self.minimized = minimized;
            let _ = self.events.send(CaptureEvent::Minimized(minimized));
        }
        self.target.gone()
    }
}
