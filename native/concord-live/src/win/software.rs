//! Computador sem encoder na placa: o processador codifica em VP9.
//!
//! O VP9 do WebRTC usa vários núcleos: 1080p30 gasta um e 1080p60, dois; o H.264 do
//! processador (OpenH264) usa um só e não passa de 1080p30 (medições no ADR 0135). Todo aparelho que abre a Salinha decodifica VP9, então
//! não há codec reserva.

use livekit::options::VideoCodec;

use crate::protocol::{EncoderInfo, Largest, Quality};

pub const CODEC: VideoCodec = VideoCodec::VP9;
pub const CODEC_NAME: &str = "vp9";

const FPS: u32 = 30;
const BITRATE: u64 = 8_000_000;
/// Até aqui, 60 fps custam o mesmo que 1080p30.
const FAST_HEIGHT: u32 = 720;

/// O maior tamanho, e a quantos fps, por núcleos lógicos: o que coube com um jogo ocupando
/// metade deles.
pub fn largest(cores: usize) -> Largest {
    let (width, height, fps) = match cores {
        12.. => (1920, 1080, 2 * FPS),
        8.. => (1920, 1080, FPS),
        4.. => (1280, 720, 2 * FPS),
        _ => (1280, 720, FPS),
    };
    Largest { width, height, fps }
}

/// O degrau pedido, até onde o processador acompanha.
pub fn limit(quality: Quality, cores: usize) -> Quality {
    let Largest { width, height, fps } = largest(cores);
    let fast = height > FAST_HEIGHT && quality.height <= FAST_HEIGHT;
    Quality {
        width: quality.width.min(width),
        height: quality.height.min(height),
        fps: quality.fps.min(if fast { 2 * FPS } else { fps }),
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
    let Largest { width: max_width, height: max_height, fps: max_fps } = largest(cores);
    EncoderInfo {
        codec: CODEC_NAME.into(),
        api: "software".into(),
        name: "VP9".into(),
        hardware: false,
        max_width,
        max_height,
        max_fps,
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
        assert_eq!((strong.width, strong.height, strong.fps, strong.max_bitrate), (1920, 1080, 60, 8_000_000));
        assert_eq!((limit(asked, 8).height, limit(asked, 8).fps), (1080, 30));
        assert_eq!(limit(asked, 4).height, 720);
        let small = Quality { width: 854, height: 480, fps: 15, max_bitrate: 1_000_000 };
        assert_eq!(limit(small, 4), small);
    }

    #[test]
    fn sessenta_quadros_em_720p_com_metade_dos_nucleos() {
        let asked = Quality { width: 1280, height: 720, fps: 60, max_bitrate: 4_500_000 };
        assert_eq!(limit(asked, 8).fps, 60);
        assert_eq!(limit(asked, 4).fps, 60);
        assert_eq!(limit(asked, 2).fps, 30);
        assert_eq!(light(asked).fps, 30);
        let window = Quality { height: 1032, ..asked };
        assert_eq!((limit(window, 8).fps, limit(window, 12).fps), (30, 60));
    }

    #[test]
    fn anuncia_o_tamanho_que_aguenta() {
        let most = |cores| (info(cores).max_height, info(cores).max_fps);
        assert_eq!([most(16), most(8), most(4), most(2)], [(1080, 60), (1080, 30), (720, 60), (720, 30)]);
        assert!(!info(4).hardware);
    }
}
