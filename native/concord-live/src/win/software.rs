//! Computador sem encoder na placa: o processador codifica em VP9.
//!
//! O VP9 do WebRTC usa vários núcleos e mantém 1080p30 ou 720p60 com menos de
//! dois deles; o H.264 do processador (OpenH264) usa um só e não passa de 1080p30
//! (medições no ADR 0135). Todo aparelho que abre a Salinha decodifica VP9, então
//! não há codec reserva.

use livekit::options::VideoCodec;

use crate::protocol::{EncoderInfo, Quality};

pub const CODEC: VideoCodec = VideoCodec::VP9;
pub const CODEC_NAME: &str = "vp9";

const FPS: u32 = 30;
const BITRATE: u64 = 5_000_000;
/// Núcleos lógicos a partir dos quais 1080p30 cabe sem travar o resto do computador.
const CORES_FOR_1080P: usize = 8;

/// 60 fps só até 720p, que custa o mesmo que 1080p30.
const FAST_HEIGHT: u32 = 720;

fn largest(cores: usize) -> (u32, u32) {
    if cores >= CORES_FOR_1080P { (1920, 1080) } else { (1280, 720) }
}

/// O degrau pedido, até onde o processador acompanha.
pub fn limit(quality: Quality, cores: usize) -> Quality {
    let (width, height) = largest(cores);
    let fast = cores >= CORES_FOR_1080P && quality.height <= FAST_HEIGHT;
    Quality {
        width: quality.width.min(width),
        height: quality.height.min(height),
        fps: quality.fps.min(if fast { 2 * FPS } else { FPS }),
        max_bitrate: quality.max_bitrate.min(BITRATE),
    }
}

/// Para a reserva em H.264, quando a placa está ocupada com a live principal: o
/// OpenH264 usa um núcleo só.
pub fn light(quality: Quality) -> Quality {
    limit(quality, 0)
}

/// Para `capacidades`, quando a placa não codifica nada.
pub fn info(cores: usize) -> EncoderInfo {
    let (max_width, max_height) = largest(cores);
    EncoderInfo {
        codec: CODEC_NAME.into(),
        api: "software".into(),
        name: "VP9".into(),
        hardware: false,
        max_width,
        max_height,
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

    #[test]
    fn sessenta_quadros_so_em_720p_e_com_nucleos_de_sobra() {
        let asked = Quality { width: 1280, height: 720, fps: 60, max_bitrate: 4_500_000 };
        assert_eq!(limit(asked, 8).fps, 60);
        assert_eq!(limit(asked, 4).fps, 30);
    }

    #[test]
    fn anuncia_o_tamanho_que_aguenta() {
        assert_eq!((info(16).max_width, info(16).max_height), (1920, 1080));
        assert_eq!((info(4).max_width, info(4).hardware), (1280, false));
    }
}
