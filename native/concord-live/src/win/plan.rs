//! O que a live publica: o codec, os limites, a camada de baixo e a reserva, a partir
//! do que a placa codifica mesmo (`Engine::rehearse`).

use livekit::options::{AudioEncoding, BackupCodec, TrackPublishOptions, VideoCodec, VideoEncoding, VideoPreset};
use livekit::prelude::TrackSource;
use livekit::webrtc::rtp_parameters::DegradationPreference;
use livekit::webrtc::rtp_sender::VideoEncoderBackend;

use super::encoder::{Codec, Working};
use super::software;
use crate::layers;
use crate::protocol::{Largest, Quality, MAX_FPS};
use crate::size::within;

/// Som da tela: música e efeitos em estéreo, sem cortar os silêncios.
const AUDIO_BITRATE: u64 = 128_000;

/// O maior tamanho e a maior banda do codec reserva: quem não abre o principal
/// costuma ser navegador antigo ou celular.
pub const BACKUP_SIZE: (u32, u32) = (1920, 1080);
const BACKUP_BITRATE: u64 = 8_000_000;

/// O limite da camada de baixo: 720 no lado menor. O WebRTC o aplica a cada quadro; uma
/// escala fixa se juntaria por um instante ao tamanho errado quando a janela muda, e a
/// placa recusa a camada minúscula que sai disso.
pub const LOW_SIZE: (u32, u32) = (3840, 720);

/// A camada de baixo, se pedida e se a principal for maior que ela.
pub fn low_layer(size: (u32, u32), wanted: bool) -> Option<VideoPreset> {
    let (width, height) = within(size, LOW_SIZE);
    let encoding = VideoEncoding { max_bitrate: layers::BITRATE, max_framerate: layers::FPS };
    (wanted && (width, height) != size).then_some(VideoPreset { width, height, encoding })
}

/// O vídeo que vai para a sala.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Plan {
    pub works: Working,
    pub quality: Quality,
    pub size: (u32, u32),
}

fn sdk_codec(codec: Option<Codec>) -> VideoCodec {
    match codec {
        Some(Codec::Av1) => VideoCodec::AV1,
        Some(Codec::H265) => VideoCodec::H265,
        Some(Codec::H264) => VideoCodec::H264,
        None => software::CODEC,
    }
}

/// O degrau pedido, até onde o encoder desta live acompanha.
pub fn allowed(quality: Quality, works: &Working) -> Quality {
    let (width, height) = works.max;
    match works.codec {
        Some(_) => Quality { width: quality.width.min(width), height: quality.height.min(height), ..quality },
        None => software::limit(quality, software::cores()),
    }
}

/// Até onde esta live vai, para o app oferecer só isso.
pub fn largest(works: &Working) -> Largest {
    let (width, height) = works.max;
    match works.codec {
        Some(_) => Largest { width, height, fps: MAX_FPS },
        None => software::largest(software::cores()),
    }
}

/// O limite do WebRTC. Na placa, sempre o maior fps: ele monta o limitador de cada camada
/// uma vez só, ao abrir o encoder, e a live que começasse em 30 nunca chegaria a 60. Quem
/// dá o ritmo é a captura (pace.rs), e quem o conta aos encoders é o `Engine::set_fps`.
pub fn encoding(quality: &Quality, hardware: bool) -> VideoEncoding {
    let fps = if hardware { MAX_FPS } else { quality.fps };
    VideoEncoding { max_bitrate: quality.max_bitrate, max_framerate: f64::from(fps) }
}

fn backend(hardware: bool) -> VideoEncoderBackend {
    if hardware {
        VideoEncoderBackend::Hardware
    } else {
        VideoEncoderBackend::Software
    }
}

/// Até onde vai a reserva; pelo processador (`hardware` falso), bem menos.
fn backup_quality(quality: &Quality, hardware: bool) -> Quality {
    let (width, height) = BACKUP_SIZE;
    let most = Quality { width, height, max_bitrate: quality.max_bitrate.min(BACKUP_BITRATE), ..*quality };
    if hardware { most } else { software::light(most) }
}

pub fn backup_encoding(quality: &Quality, hardware: bool) -> VideoEncoding {
    encoding(&backup_quality(quality, hardware), hardware)
}

/// O H.264 de quem não decodifica o principal; só é codificado se alguém precisar.
fn backup(plan: &Plan) -> Option<BackupCodec> {
    let hardware = plan.works.backup;
    let most = backup_quality(&plan.quality, hardware);
    matches!(plan.works.codec, Some(Codec::Av1 | Codec::H265)).then(|| BackupCodec {
        codec: VideoCodec::H264,
        encoding: encoding(&most, hardware),
        max_width: most.width,
        max_height: most.height,
        video_encoder: backend(hardware),
    })
}

pub fn video_options(plan: &Plan) -> TrackPublishOptions {
    // VP9 vai numa camada só: duas dobrariam o trabalho do processador.
    let layer = low_layer(plan.size, plan.works.low);
    TrackPublishOptions {
        source: TrackSource::Screenshare,
        video_codec: sdk_codec(plan.works.codec),
        video_encoder: backend(plan.works.codec.is_some()),
        backup: backup(plan),
        video_encoding: Some(encoding(&plan.quality, plan.works.codec.is_some())),
        simulcast: layer.is_some(),
        simulcast_layers: layer.map(|layer| vec![layer]),
        // Texto legível: com pouca banda solta quadros, não resolução (ADR 0020).
        degradation_preference: Some(DegradationPreference::MaintainResolution),
        ..Default::default()
    }
}

pub fn audio_options() -> TrackPublishOptions {
    TrackPublishOptions {
        source: TrackSource::ScreenshareAudio,
        audio_encoding: Some(AudioEncoding { max_bitrate: AUDIO_BITRATE }),
        dtx: false,
        red: false,
        ..Default::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const QUALITY: Quality = Quality { width: 3840, height: 2160, fps: 60, max_bitrate: 25_000_000 };
    const SOFTWARE: Plan = plan(None, false);

    const fn plan(codec: Option<Codec>, rest: bool) -> Plan {
        Plan { works: Working { codec, max: (4096, 2304), low: rest, backup: rest }, quality: QUALITY, size: (3840, 2160) }
    }

    #[test]
    fn publica_na_placa_ou_no_processador() {
        let hardware = video_options(&plan(Some(Codec::H265), true));
        assert_eq!((hardware.video_codec, hardware.video_encoder), (VideoCodec::H265, VideoEncoderBackend::Hardware));
        assert!(hardware.simulcast);
        let software = video_options(&SOFTWARE);
        assert_eq!((software.video_codec, software.video_encoder), (VideoCodec::VP9, VideoEncoderBackend::Software));
        assert!(!software.simulcast);
    }

    /// Regressão: a janela maximizada, ou o degrau que a pessoa subia, abria um encoder maior
    /// do que a placa aceita, e a live saía do motor nativo.
    #[test]
    fn nenhum_degrau_passa_do_que_a_placa_aceita() {
        let small = Working { max: (1920, 1088), ..plan(Some(Codec::H264), true).works };
        let quality = allowed(QUALITY, &small);
        assert_eq!((quality.width, quality.height, quality.fps), (1920, 1088, 60));
        assert_eq!(largest(&small), Largest { width: 1920, height: 1088, fps: 60 });
        assert_eq!(allowed(QUALITY, &plan(Some(Codec::H264), true).works), QUALITY);
    }

    /// Regressão: a live que começava em 30 fps e subia para 60 seguia em 30.
    #[test]
    fn na_placa_o_limite_do_webrtc_e_sempre_60_e_no_processador_o_do_degrau() {
        let slow = Quality { fps: 30, ..QUALITY };
        assert_eq!(encoding(&slow, true).max_framerate, 60.0);
        assert_eq!(encoding(&slow, false).max_framerate, 30.0);
        assert_eq!(backup_encoding(&slow, true).max_framerate, 60.0);
        // A captura segue a 60: é este limite que segura a reserva do processador.
        assert_eq!(backup_encoding(&QUALITY, false).max_framerate, 30.0);
    }

    #[test]
    fn camada_de_baixo_tem_720_no_lado_menor() {
        let size = |main| low_layer(main, true).map(|layer| (layer.width, layer.height));
        assert_eq!(size((3840, 2160)), Some((1280, 720)));
        assert_eq!(size((3440, 1440)), Some((1720, 720)));
        assert_eq!(size((1200, 2000)), Some((720, 1200)));
        assert_eq!(size((1280, 720)), None);
        assert_eq!(size((360, 800)), None);
        assert!(low_layer((3840, 2160), false).is_none());
    }

    #[test]
    fn placa_que_so_abre_um_encoder_vai_sem_a_camada_e_com_a_reserva_no_processador() {
        let plan = plan(Some(Codec::H265), false);
        assert!(!video_options(&plan).simulcast);
        let backup = backup(&plan).unwrap();
        assert_eq!(backup.video_encoder, VideoEncoderBackend::Software);
        assert_eq!((backup.max_height, backup.encoding.max_framerate), (720, 30.0));
    }

    #[test]
    fn reserva_em_h264_so_para_codec_que_nem_todos_abrem() {
        let backup = backup(&plan(Some(Codec::Av1), true)).unwrap();
        assert_eq!((backup.codec, backup.video_encoder), (VideoCodec::H264, VideoEncoderBackend::Hardware));
        assert_eq!((backup.max_height, backup.encoding.max_bitrate), (1080, 8_000_000));
        assert!(super::backup(&plan(Some(Codec::H264), true)).is_none());
        assert!(super::backup(&SOFTWARE).is_none());
    }
}
