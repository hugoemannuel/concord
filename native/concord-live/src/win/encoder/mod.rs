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
use std::sync::Arc;

use windows::Win32::Graphics::Gdi::HMONITOR;

use super::frame::Frame;
use super::gpu::{adapters, Adapter, Gpu, VENDOR_NVIDIA};
use crate::protocol::{CodecChoice, EncoderChoice, EncoderInfo, Quality};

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

/// A placa e os encoders de uma live.
pub struct Engine {
    pub gpu: Arc<Gpu>,
    pub encoders: Vec<Support>,
}

impl Engine {
    /// A placa do monitor transmitido se ela codifica o que foi pedido; senão a
    /// primeira que codifica. Nenhuma codifica: a do monitor, sem encoder (o
    /// WebRTC usa o do processador).
    pub fn choose(monitor: Option<HMONITOR>, api: EncoderChoice, codec: CodecChoice) -> Result<Self, String> {
        let mut spare = None;
        for adapter in adapters(monitor) {
            let gpu = match Gpu::new(adapter) {
                Ok(gpu) => Arc::new(gpu),
                Err(error) => {
                    eprintln!("placa: {error}");
                    continue;
                }
            };
            let mut encoders = supported(&gpu);
            encoders.retain(|s| s.api.wanted(api));
            if encoders.iter().any(|s| s.codec.wanted(codec)) {
                return Ok(Self { gpu, encoders });
            }
            spare.get_or_insert(Self { gpu, encoders });
        }
        spare.ok_or_else(|| "nenhuma placa com Direct3D 11".into())
    }

    pub fn encodes(&self, codec: Codec) -> bool {
        self.encoders.iter().any(|s| s.codec == codec)
    }

    /// O codec da live: o pedido, se a placa codifica; senão o melhor que ela
    /// tem. `None` = só o do processador.
    fn codec(&self, choice: CodecChoice) -> Option<Codec> {
        let pick = |choice| self.encoders.iter().map(|s| s.codec).find(|c| c.wanted(choice));
        pick(choice).or_else(|| pick(CodecChoice::Auto))
    }

    /// O codec da live, já testado: abre o encoder de verdade no tamanho dela.
    /// Placa que lista o codec mas não aguenta o tamanho passa para o próximo.
    pub fn working_codec(&self, choice: CodecChoice, size: (u32, u32), quality: &Quality) -> Option<Codec> {
        let first = self.codec(choice)?;
        let others = BEST_FIRST.into_iter().filter(|&codec| codec != first);
        std::iter::once(first).chain(others).find(|&codec| {
            let fps = f64::from(quality.fps);
            let effort = Effort::for_video(size.0, size.1, fps);
            let config = Config { codec, width: size.0, height: size.1, fps, bitrate: quality.max_bitrate, effort };
            self.open(config, Arc::new(|_| {})).is_ok()
        })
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
                    eprintln!("{} {:?}: {error}", support.name, config);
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
