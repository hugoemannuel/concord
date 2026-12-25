//! O que a sessão (na sala) e a thread da captura trocam.

use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

use livekit::webrtc::video_source::native::NativeVideoSource;

use crate::protocol::Quality;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CaptureEvent {
    /// O primeiro quadro, e cada mudança.
    Size(Sizes),
    Minimized(bool),
    /// A janela fechou ou o monitor foi desligado.
    Closed,
    Failed(String),
    /// O encoder ou a placa parou.
    Broken(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Sizes {
    /// A janela ou a tela.
    pub source: (u32, u32),
    /// O vídeo que sai dela.
    pub video: (u32, u32),
}

/// O que a sessão muda com a captura no ar.
pub struct Controls {
    quality: Mutex<Quality>,
    /// A faixa publicada; vazia até publicar.
    sink: Mutex<Option<NativeVideoSource>>,
    pub preview: AtomicBool,
    pub stop: AtomicBool,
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

    pub fn sink(&self) -> Option<NativeVideoSource> {
        self.sink.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn set_sink(&self, sink: Option<NativeVideoSource>) {
        *self.sink.lock().unwrap_or_else(|e| e.into_inner()) = sink;
    }
}
