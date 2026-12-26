//! O ensaio antes de publicar: o que da live a placa codifica mesmo.

use std::sync::mpsc::channel;
use std::sync::Arc;
use std::time::{Duration, Instant};

use super::{Backend, Codec, Config, Encoded, Engine, BEST_FIRST};
use crate::protocol::{CodecChoice, Quality};
use crate::win::frame::FramePool;

/// O que a live quer codificar: a principal, a camada de baixo e a reserva em H.264.
pub struct Wanted {
    pub choice: CodecChoice,
    pub size: (u32, u32),
    pub quality: Quality,
    pub low: Option<(u32, u32)>,
    pub backup: (u32, u32),
}

/// O que dela a placa codifica mesmo.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Working {
    /// `None` = só o do processador.
    pub codec: Option<Codec>,
    pub low: bool,
    pub backup: bool,
}

/// Quanto esperar o primeiro quadro de um encoder em teste.
const REHEARSAL: Duration = Duration::from_secs(2);

impl Engine {
    /// Codifica um quadro de verdade de cada vídeo da live, com todos abertos juntos:
    /// a placa pode listar um codec e não aguentar o tamanho, abrir e falhar no primeiro
    /// quadro, ou aceitar poucos encoders ao mesmo tempo (outro programa também conta).
    pub fn rehearse(&self, wanted: &Wanted) -> Working {
        let Quality { fps, max_bitrate, .. } = wanted.quality;
        let first = self.codec(wanted.choice);
        let others = BEST_FIRST.into_iter().filter(|&codec| Some(codec) != first);
        for codec in first.into_iter().chain(others.filter(|_| first.is_some())) {
            let main = Config::new(codec, wanted.size, f64::from(fps), max_bitrate);
            let Some(_main) = self.first_frame(main) else { continue };
            let small = |codec, size| self.first_frame(Config::new(codec, size, 30.0, 3_000_000));
            let low = wanted.low.and_then(|size| small(codec, size));
            let backup = (codec != Codec::H264).then(|| small(Codec::H264, wanted.backup)).flatten();
            return Working { codec: Some(codec), low: low.is_some(), backup: backup.is_some() };
        }
        Working { codec: None, low: false, backup: false }
    }

    /// O encoder, se abriu e codificou um quadro.
    fn first_frame(&self, config: Config) -> Option<Box<dyn Backend>> {
        let (out, done) = channel();
        let sink = move |encoded: Encoded| {
            if !encoded.data.is_empty() {
                let _ = out.send(());
            }
        };
        let mut backend = self.open(config, Arc::new(sink)).ok()?;
        let mut pool = FramePool::default();
        let start = Instant::now();
        for id in 1.. {
            // Alguns encoders só soltam o primeiro depois de receber outros.
            let frame = pool.take(&self.gpu, config.width, config.height).ok()?;
            let submitted = frame.map(|frame| backend.submit(&frame, id, id == 1));
            if let Some(Err(error)) = submitted {
                note!("encoder em teste ({config:?}): {error}");
                return None;
            }
            if done.recv_timeout(Duration::from_millis(30)).is_ok() {
                return Some(backend);
            }
            if start.elapsed() > REHEARSAL {
                break;
            }
        }
        note!("encoder em teste ({config:?}): nenhum quadro");
        None
    }
}
