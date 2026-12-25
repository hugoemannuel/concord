//! Computador sem encoder na placa: o processador codifica em VP9.
//!
//! Em 1080p30 o VP9 do WebRTC usa vários núcleos e mantém os 30 fps; o H.264 do
//! processador (OpenH264) usa um só e fica em 20 (medições no ADR 0135). Todo
//! aparelho que abre a Salinha decodifica VP9, então não há codec reserva.

use livekit::options::VideoCodec;

use crate::protocol::Quality;

pub const CODEC: VideoCodec = VideoCodec::VP9;
pub const CODEC_NAME: &str = "vp9";

const FPS: u32 = 30;
const BITRATE: u64 = 5_000_000;
/// O VP9 do WebRTC descarta quadros ao medir o limite dele numa janela: com 30
/// por segundo e limite 30, às vezes saíam só 16.
pub const FPS_SLACK: u32 = 2;
/// Núcleos lógicos a partir dos quais 1080p30 cabe sem travar o resto do computador.
const CORES_FOR_1080P: usize = 8;

/// O degrau pedido, até onde o processador acompanha.
pub fn limit(quality: Quality, cores: usize) -> Quality {
    let (width, height) = if cores >= CORES_FOR_1080P { (1920, 1080) } else { (1280, 720) };
    Quality {
        width: quality.width.min(width),
        height: quality.height.min(height),
        fps: quality.fps.min(FPS),
        max_bitrate: quality.max_bitrate.min(BITRATE),
    }
}

pub fn cores() -> usize {
    std::thread::available_parallelism().map_or(1, usize::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn o_processador_nao_tenta_4k60() {
        let asked = Quality { width: 3840, height: 2160, fps: 60, max_bitrate: 25_000_000 };
        let strong = limit(asked, 16);
        assert_eq!((strong.width, strong.height, strong.fps, strong.max_bitrate), (1920, 1080, 30, 5_000_000));
        assert_eq!(limit(asked, 4).height, 720);
        let small = Quality { width: 854, height: 480, fps: 15, max_bitrate: 1_000_000 };
        assert_eq!(limit(small, 4), small);
    }
}
