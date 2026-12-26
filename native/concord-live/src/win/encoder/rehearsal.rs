//! O ensaio antes de publicar: o que da live a placa codifica mesmo.

use std::sync::mpsc::channel;
use std::sync::Arc;
use std::time::{Duration, Instant};

use super::{mf, Api, Backend, Codec, Config, Encoded, Engine, Support, BEST_FIRST, SIZES};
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
    /// O maior vídeo que esse codec aceita nesta live.
    pub max: (u32, u32),
    pub low: bool,
    pub backup: bool,
}

impl Working {
    /// Nada na placa.
    pub const NONE: Self = Self { codec: None, max: (0, 0), low: false, backup: false };
}

/// Quanto esperar o primeiro quadro de um encoder em teste.
const REHEARSAL: Duration = Duration::from_secs(2);

/// Do tamanho pedido para baixo, até um que a placa codifique. Placa que demora a recusar não
/// é problema de tamanho: a live não espera por mais tentativas.
fn descend(asked: Quality, patience: Duration, mut attempt: impl FnMut(Quality) -> Option<Working>) -> Option<Working> {
    let start = Instant::now();
    let smaller = SIZES.into_iter().filter(|&(width, height)| width < asked.width || height < asked.height);
    std::iter::once((asked.width, asked.height))
        .chain(smaller)
        .take_while(|_| start.elapsed() < patience)
        .find_map(|(width, height)| {
            attempt(Quality { width: width.min(asked.width), height: height.min(asked.height), ..asked })
        })
}

/// O limite medido, a 60 fps, nunca abaixo do vídeo que acabou de passar no ensaio: a placa
/// pode aceitar aquele tamanho só a 30.
fn covering(limit: (u32, u32), passed: (u32, u32)) -> (u32, u32) {
    (limit.0.max(passed.0), limit.1.max(passed.1))
}

impl Engine {
    /// Codifica um quadro de verdade de cada vídeo da live, com todos abertos juntos:
    /// a placa pode listar um codec e não aguentar o tamanho, abrir e falhar no primeiro
    /// quadro, ou aceitar poucos encoders ao mesmo tempo (outro programa também conta).
    ///
    /// `wanted`: o que a live publica em cada degrau.
    pub fn rehearse(&self, asked: Quality, wanted: impl Fn(Quality) -> Wanted) -> Working {
        let limited = |quality: Quality| {
            let live = wanted(quality);
            let works = self.attempt(&live)?;
            let max =
                if quality == asked { covering(self.reach(works), live.size) } else { (quality.width, quality.height) };
            if max < (asked.width, asked.height) {
                note!("a placa só codifica até {}x{}", max.0, max.1);
            }
            Some(Working { max, ..works })
        };
        descend(asked, REHEARSAL, limited).unwrap_or(Working::NONE)
    }

    fn support(&self, codec: Codec) -> Option<&Support> {
        self.encoders.iter().find(|s| s.codec == codec)
    }

    /// Até onde a live pode crescer depois (a janela maximizada, um degrau acima).
    fn reach(&self, works: Working) -> (u32, u32) {
        let by_windows = works.codec.filter(|&codec| self.support(codec).is_some_and(|s| s.api == Api::Mf));
        by_windows.and_then(|codec| mf::largest(&self.gpu, codec)).unwrap_or(works.max)
    }

    fn attempt(&self, wanted: &Wanted) -> Option<Working> {
        let Quality { fps, max_bitrate, .. } = wanted.quality;
        let first = self.codec(wanted.choice);
        let others = BEST_FIRST.into_iter().filter(|&codec| Some(codec) != first);
        for codec in first.into_iter().chain(others.filter(|_| first.is_some())) {
            let Some(&Support { max, ref name, .. }) = self.support(codec) else { continue };
            let main = Config::new(codec, wanted.size, f64::from(fps), max_bitrate);
            if wanted.size.0 > max.0 || wanted.size.1 > max.1 {
                self.refuse(name, &main, "passa do limite da placa");
                continue;
            }
            let Some(_main) = self.first_frame(main) else { continue };
            let small = |codec, size| self.first_frame(Config::new(codec, size, 30.0, 3_000_000));
            let low = wanted.low.and_then(|size| small(codec, size));
            let backup = (codec != Codec::H264).then(|| small(Codec::H264, wanted.backup)).flatten();
            return Some(Working { codec: Some(codec), max, low: low.is_some(), backup: backup.is_some() });
        }
        None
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
                self.refuse(&backend.name().to_string_lossy(), &config, &error);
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
        self.refuse(&backend.name().to_string_lossy(), &config, "nenhum quadro");
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ASKED: Quality = Quality { width: 3840, height: 2160, fps: 60, max_bitrate: 25_000_000 };
    const PATIENCE: Duration = Duration::from_secs(60);

    fn up_to(height: u32) -> impl Fn(Quality) -> Option<Working> {
        move |quality| (quality.height <= height).then_some(Working { max: (quality.width, quality.height), ..Working::NONE })
    }

    /// Regressão: a placa que não passa de 1080p recusava a tela em 4K, e a live ia para o
    /// processador.
    #[test]
    fn placa_que_so_vai_ate_1080p_fica_com_a_live_em_1080p() {
        let max = |height| descend(ASKED, PATIENCE, up_to(height)).map(|works| works.max);
        assert_eq!(max(2160), Some((3840, 2160)));
        assert_eq!(max(1440), Some((2560, 1440)));
        assert_eq!(max(1088), Some((1920, 1080)));
        assert_eq!(max(480), None);
    }

    #[test]
    fn o_limite_nunca_fica_abaixo_do_que_passou_no_ensaio() {
        assert_eq!(covering((2560, 1440), (3840, 2160)), (3840, 2160));
        assert_eq!(covering((3840, 2160), (1920, 1080)), (3840, 2160));
    }

    #[test]
    fn nao_tenta_o_que_ja_e_menor_nem_insiste_com_placa_travada() {
        let tries = |asked: Quality, patience| {
            let mut seen = Vec::new();
            descend(asked, patience, |quality| {
                seen.push((quality.width, quality.height));
                None
            });
            seen
        };
        assert_eq!(tries(ASKED, PATIENCE).len(), 3);
        assert_eq!(tries(Quality { width: 1920, height: 1080, ..ASKED }, PATIENCE), [(1920, 1080)]);
        assert!(tries(ASKED, Duration::ZERO).len() <= 1);
    }
}
