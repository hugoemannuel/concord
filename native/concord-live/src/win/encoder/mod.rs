//! Encoders de vídeo da live no Windows e a escolha entre eles.
//!
//! Cada `Backend` recebe quadros NV12 da placa e devolve o vídeo codificado por
//! um `Sink`, de uma thread dele. Quem manda (banda, quadro-chave) é o WebRTC,
//! pela ponte em bridge.rs.

#[cfg(test)]
mod bench;
pub mod bridge;
mod mf;
mod nvenc;
mod worker;

use std::ffi::CStr;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::mpsc::channel;
use std::sync::Arc;
use std::time::{Duration, Instant};

use windows::Win32::Graphics::Gdi::HMONITOR;

use super::frame::{Frame, FramePool};
use super::gpu::{adapters, Adapter, Gpu, VENDOR_NVIDIA};
use crate::protocol::{CodecChoice, EncoderChoice, EncoderInfo, Quality, MAX_FPS};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Codec {
    H264 = 0,
    H265 = 1,
    Av1 = 2,
}

/// Do melhor para o pior na mesma banda.
pub const BEST_FIRST: [Codec; 3] = [Codec::Av1, Codec::H265, Codec::H264];

impl Codec {
    pub fn name(self) -> &'static str {
        match self {
            Codec::H264 => "h264",
            Codec::H265 => "h265",
            Codec::Av1 => "av1",
        }
    }

    fn from_id(id: i32) -> Option<Self> {
        [Codec::H264, Codec::H265, Codec::Av1].into_iter().find(|&c| c as i32 == id)
    }

    fn wanted(self, choice: CodecChoice) -> bool {
        match choice {
            CodecChoice::Auto => true,
            CodecChoice::Av1 => self == Codec::Av1,
            CodecChoice::H265 => self == Codec::H265,
            CodecChoice::H264 => self == Codec::H264,
        }
    }
}

/// Quanto caprichar em cada quadro.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Effort {
    Quality,
    Fast,
}

/// Até aqui (pixels por segundo) a placa capricha com folga de sobra: 1440p60
/// ultrawide passa, 4K60 não. Ver as medições do ADR 0135.
const QUALITY_PIXEL_RATE: f64 = 300e6;

impl Effort {
    pub fn for_video(width: u32, height: u32, fps: f64) -> Self {
        if f64::from(width) * f64::from(height) * fps <= QUALITY_PIXEL_RATE {
            Self::Quality
        } else {
            Self::Fast
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Config {
    pub codec: Codec,
    pub width: u32,
    pub height: u32,
    pub fps: f64,
    pub bitrate: u64,
    pub effort: Effort,
}

impl Config {
    pub fn new(codec: Codec, (width, height): (u32, u32), fps: f64, bitrate: u64) -> Self {
        Self { codec, width, height, fps, bitrate, effort: Effort::for_video(width, height, fps) }
    }

    /// O mesmo vídeo em outro ritmo.
    pub fn at(self, fps: f64) -> Self {
        Self::new(self.codec, (self.width, self.height), fps, self.bitrate)
    }
}

/// Um quadro que saiu do encoder; `data` vazio = o encoder o descartou.
pub struct Encoded<'a> {
    pub id: u64,
    pub data: &'a [u8],
    pub key: bool,
    /// QP médio na escala do WebRTC; -1 = não informado.
    pub qp: i32,
}

pub type Sink = Arc<dyn Fn(Encoded) + Send + Sync>;

#[derive(Debug, PartialEq, Eq)]
pub enum Submit {
    Queued,
    /// Já há quadros demais no encoder: este é descartado.
    Full,
}

/// Um encoder aberto. Soltar (`drop`) espera o que está em andamento: depois
/// disso o `Sink` não é mais chamado.
pub trait Backend: Send {
    fn submit(&mut self, frame: &Arc<Frame>, id: u64, key: bool) -> Result<Submit, String>;
    fn rates(&mut self, bitrate: u64, fps: f64);
    /// Troca de fps sem reabrir?
    fn retimes(&self) -> bool {
        false
    }
    /// O nome nas estatísticas.
    fn name(&self) -> &'static CStr;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Api {
    Nvenc,
    Mf,
}

impl Api {
    fn name(self) -> &'static str {
        match self {
            Api::Nvenc => "nvenc",
            Api::Mf => "mf",
        }
    }

    fn wanted(self, choice: EncoderChoice) -> bool {
        match choice {
            EncoderChoice::Auto => true,
            EncoderChoice::Nvenc => self == Api::Nvenc,
            EncoderChoice::Mf => self == Api::Mf,
            EncoderChoice::Software | EncoderChoice::Vaapi => false,
        }
    }
}

/// Um codec que uma placa codifica.
#[derive(Debug, Clone, PartialEq)]
pub struct Support {
    pub codec: Codec,
    pub api: Api,
    pub name: String,
    pub max: (u32, u32),
}

impl Support {
    fn info(&self) -> EncoderInfo {
        EncoderInfo {
            codec: self.codec.name().into(),
            api: self.api.name().into(),
            name: self.name.clone(),
            hardware: true,
            max_width: self.max.0,
            max_height: self.max.1,
            max_fps: MAX_FPS,
        }
    }
}

/// O que a placa codifica, na ordem de preferência: por codec e, no mesmo
/// codec, NVENC antes do Media Foundation.
fn supported(gpu: &Gpu) -> Vec<Support> {
    let mut found = if gpu.adapter.vendor == VENDOR_NVIDIA { nvenc::supported(gpu) } else { Vec::new() };
    found.extend(mf::supported(&gpu.adapter));
    found.sort_by_key(|s| BEST_FIRST.iter().position(|&c| c == s.codec));
    found
}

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

/// A placa e os encoders de uma live.
pub struct Engine {
    pub gpu: Arc<Gpu>,
    pub encoders: Vec<Support>,
    /// O fps do degrau no ar. O WebRTC não o conta aos encoders: para ele, a live é sempre
    /// a 60 (plan.rs).
    fps: AtomicU32,
}

impl Engine {
    fn new(gpu: Arc<Gpu>, encoders: Vec<Support>) -> Self {
        Self { gpu, encoders, fps: AtomicU32::new(u32::MAX) }
    }

    pub fn set_fps(&self, fps: u32) {
        self.fps.store(fps, Ordering::Relaxed);
    }

    /// O fps de uma camada: o do degrau, até o limite dela.
    fn fps(&self, limit: f64) -> f64 {
        f64::from(self.fps.load(Ordering::Relaxed)).min(limit)
    }

    /// A placa do monitor transmitido se ela codifica o que foi pedido; senão a
    /// primeira que codifica. Nenhuma codifica: a do monitor, sem encoder (o
    /// WebRTC usa o do processador).
    pub fn choose(monitor: Option<HMONITOR>, api: EncoderChoice, codec: CodecChoice) -> Result<Self, String> {
        let mut spare = None;
        for adapter in adapters(monitor) {
            adapter.go_first();
            let gpu = match Gpu::new(adapter) {
                Ok(gpu) => Arc::new(gpu),
                Err(error) => {
                    note!("placa: {error}");
                    continue;
                }
            };
            let mut encoders = supported(&gpu);
            encoders.retain(|s| s.api.wanted(api));
            if encoders.iter().any(|s| s.codec.wanted(codec)) {
                return Ok(Self::new(gpu, encoders));
            }
            spare.get_or_insert(Self::new(gpu, encoders));
        }
        spare.ok_or_else(|| "nenhuma placa com Direct3D 11".into())
    }

    /// O codec da live: o pedido, se a placa codifica; senão o melhor que ela
    /// tem. `None` = só o do processador.
    fn codec(&self, choice: CodecChoice) -> Option<Codec> {
        let pick = |choice| self.encoders.iter().map(|s| s.codec).find(|c| c.wanted(choice));
        pick(choice).or_else(|| pick(CodecChoice::Auto))
    }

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

    fn open(&self, config: Config, sink: Sink) -> Result<Box<dyn Backend>, String> {
        let mut last = format!("sem encoder para {:?}", config.codec);
        for support in self.encoders.iter().filter(|s| s.codec == config.codec) {
            let opened: Result<Box<dyn Backend>, String> = match support.api {
                Api::Nvenc => nvenc::open(self.gpu.clone(), config, sink.clone()).map(|e| Box::new(e) as _),
                Api::Mf => mf::open(self.gpu.clone(), config, sink.clone()).map(|e| Box::new(e) as _),
            };
            match opened {
                Ok(backend) => return Ok(backend),
                Err(error) => {
                    note!("{} {:?}: {error}", support.name, config);
                    last = error;
                }
            }
        }
        Err(last)
    }
}

/// Tudo o que as placas da máquina codificam, sem repetir codec (`capacidades`).
pub fn capabilities() -> Vec<EncoderInfo> {
    let per_gpu = |adapter: Adapter| Gpu::new(adapter).map(|gpu| supported(&gpu)).unwrap_or_default();
    let mut all: Vec<Support> = adapters(None).into_iter().flat_map(per_gpu).collect();
    all.sort_by_key(|s| BEST_FIRST.iter().position(|&c| c == s.codec));
    all.dedup_by_key(|s| s.codec);
    all.iter().map(Support::info).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_escolha_de_codec_filtra_so_o_que_foi_pedido() {
        assert!(BEST_FIRST.iter().all(|c| c.wanted(CodecChoice::Auto)));
        assert_eq!(BEST_FIRST.iter().filter(|c| c.wanted(CodecChoice::H265)).count(), 1);
        assert!(!Codec::H264.wanted(CodecChoice::Av1));
    }

    #[test]
    fn capricha_ate_1440p60_e_acelera_em_4k60() {
        assert_eq!(Effort::for_video(2560, 1440, 60.0), Effort::Quality);
        assert_eq!(Effort::for_video(3440, 1440, 60.0), Effort::Quality);
        assert_eq!(Effort::for_video(3840, 2160, 30.0), Effort::Quality);
        assert_eq!(Effort::for_video(3840, 2160, 60.0), Effort::Fast);
    }

    #[test]
    fn o_numero_do_codec_e_o_da_ponte_em_c() {
        for codec in BEST_FIRST {
            assert_eq!(Codec::from_id(codec as i32), Some(codec));
        }
        assert_eq!(Codec::from_id(3), None);
    }
}
