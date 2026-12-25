//! Os ajustes do NVENC para uma live: baixa latência com qualidade, sem quadro B
//! nem quadro-chave periódico (o WebRTC pede quando alguém precisa).

use super::api::{CONFIG_VER, INITIALIZE_VER, RC_VER};
use super::sys::*;
use crate::win::encoder::{Codec, Config, Effort};

const fn guid(a: u32, b: u16, c: u16, d: [u8; 8]) -> GUID {
    GUID { Data1: a, Data2: b, Data3: c, Data4: d }
}
const H264: GUID = guid(0x6bc82762, 0x4e63, 0x4ca4, [0xaa, 0x85, 0x1e, 0x50, 0xf3, 0x21, 0xf6, 0xbf]);
const HEVC: GUID = guid(0x790cdc88, 0x4522, 0x4d7b, [0x94, 0x25, 0xbd, 0xa9, 0x97, 0x5f, 0x76, 0x03]);
const AV1: GUID = guid(0x0a352289, 0x0aa7, 0x4759, [0x86, 0x2d, 0x5d, 0x15, 0xcd, 0x16, 0xd2, 0x54]);
const H264_HIGH: GUID = guid(0xe7cbc309, 0x4f7a, 0x4b89, [0xaf, 0x2a, 0xd5, 0x37, 0xc9, 0x2b, 0xe3, 0x10]);
const HEVC_MAIN: GUID = guid(0xb514c39a, 0xb55b, 0x40fa, [0x87, 0x8f, 0xf1, 0x25, 0x3b, 0x4d, 0xfd, 0xec]);
const AV1_MAIN: GUID = guid(0x5f2a39f5, 0xf14e, 0x4f95, [0x9a, 0x9e, 0xb7, 0x6d, 0x56, 0x8f, 0xcf, 0x97]);
pub const PRESETS: [GUID; 7] = [
    guid(0xfc0a8d3e, 0x45f8, 0x4cf8, [0x80, 0xc7, 0x29, 0x88, 0x71, 0x59, 0x0e, 0xbf]),
    guid(0xf581cfb8, 0x88d6, 0x4381, [0x93, 0xf0, 0xdf, 0x13, 0xf9, 0xc2, 0x7d, 0xab]),
    guid(0x36850110, 0x3a07, 0x441f, [0x94, 0xd5, 0x36, 0x70, 0x63, 0x1f, 0x91, 0xf6]),
    guid(0x90a7b826, 0xdf06, 0x4862, [0xb9, 0xd2, 0xcd, 0x6d, 0x73, 0xa0, 0x86, 0x81]),
    guid(0x21c6e6b4, 0x297a, 0x4cba, [0x99, 0x8f, 0xb6, 0xcb, 0xde, 0x72, 0xad, 0xe3]),
    guid(0x8e75c279, 0x6299, 0x4ab6, [0x83, 0x02, 0x0b, 0x21, 0x5a, 0x33, 0x5c, 0xf5]),
    guid(0x84848c12, 0x6f71, 0x4c13, [0x93, 0x1b, 0x53, 0xe2, 0x83, 0xf5, 0x79, 0x74]),
];

// Posições dentro dos `bits` de cada estrutura (nvEncodeAPI.h).
const RC_AQ: u32 = 1 << 3;
const RC_TEMPORAL_AQ: u32 = 1 << 8;
const RC_ZERO_REORDER: u32 = 1 << 9;
const RC_AQ_STRENGTH_SHIFT: u32 = 12;
const H264_REPEAT_HEADERS: u32 = 1 << 12;
const HEVC_REPEAT_HEADERS: u32 = 1 << 7;
const AV1_REPEAT_HEADERS: u32 = 1 << 5;

/// O que dá para mexer sem mudar o resto; os valores vêm das medições do ADR 0135.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Tuning {
    /// 1 (rápido) a 7 (melhor).
    pub preset: usize,
    pub info: NV_ENC_TUNING_INFO,
    pub multi_pass: NV_ENC_MULTI_PASS,
    pub spatial_aq: bool,
    pub temporal_aq: bool,
    /// Tamanho do balde de bits, em quadros.
    pub vbv_frames: f64,
}

impl Tuning {
    pub fn for_config(config: &Config) -> Self {
        Self {
            preset: match config.effort {
                Effort::Quality => 4,
                Effort::Fast => 1,
            },
            info: NV_ENC_TUNING_INFO_ULTRA_LOW_LATENCY,
            // Em texto rolando vale 16 pontos de VMAF, por 5% da velocidade.
            multi_pass: NV_ENC_TWO_PASS_QUARTER_RESOLUTION,
            // O AQ tira bits das bordas de texto e de interface: pior em tudo o que medimos.
            spatial_aq: false,
            temporal_aq: false,
            vbv_frames: 8.0,
        }
        .with_env()
    }

    /// A bancada troca os ajustes sem recompilar (SALINHA_ENCODER="preset=5,vbv=2").
    fn with_env(mut self) -> Self {
        let Ok(text) = std::env::var("SALINHA_ENCODER") else { return self };
        for (key, value) in text.split(',').filter_map(|pair| pair.split_once('=')) {
            let number: f64 = value.parse().unwrap_or(0.0);
            match key {
                "preset" => self.preset = (number as usize).clamp(1, 7),
                "info" => self.info = number as NV_ENC_TUNING_INFO,
                "passes" => self.multi_pass = number as NV_ENC_MULTI_PASS,
                "aq" => self.spatial_aq = number != 0.0,
                "taq" => self.temporal_aq = number != 0.0,
                "vbv" => self.vbv_frames = number,
                _ => eprintln!("SALINHA_ENCODER: {key}?"),
            }
        }
        self
    }
}

pub fn codec_guid(codec: Codec) -> GUID {
    match codec {
        Codec::H264 => H264,
        Codec::H265 => HEVC,
        Codec::Av1 => AV1,
    }
}

fn rate_control(rc: &mut NV_ENC_RC_PARAMS, bitrate: u64, fps: f64, tuning: &Tuning) {
    let bitrate = bitrate.min(u32::MAX as u64) as u32;
    let bucket = (f64::from(bitrate) / fps.max(1.0) * tuning.vbv_frames) as u32;
    rc.version = RC_VER;
    rc.rateControlMode = NV_ENC_PARAMS_RC_CBR;
    rc.averageBitRate = bitrate;
    rc.maxBitRate = bitrate;
    rc.vbvBufferSize = bucket;
    rc.vbvInitialDelay = bucket;
    rc.multiPass = tuning.multi_pass;
    rc.bits |= RC_ZERO_REORDER;
    rc.bits &= !(RC_AQ | RC_TEMPORAL_AQ | 15 << RC_AQ_STRENGTH_SHIFT);
    if tuning.spatial_aq {
        rc.bits |= RC_AQ;
    }
    if tuning.temporal_aq {
        rc.bits |= RC_TEMPORAL_AQ;
    }
}

/// Diz a quem decodifica que o vídeo é BT.709 de faixa limitada.
fn describe_color(vui: &mut NV_ENC_CONFIG_H264_VUI_PARAMETERS) {
    vui.videoSignalTypePresentFlag = 1;
    vui.videoFormat = NV_ENC_VUI_VIDEO_FORMAT_UNSPECIFIED;
    vui.videoFullRangeFlag = 0;
    vui.colourDescriptionPresentFlag = 1;
    vui.colourPrimaries = NV_ENC_VUI_COLOR_PRIMARIES_BT709;
    vui.transferCharacteristics = NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT709;
    vui.colourMatrix = NV_ENC_VUI_MATRIX_COEFFS_BT709;
    // Sem reordenar quadros: o decodificador mostra cada um assim que chega.
    vui.bitstreamRestrictionFlag = 1;
}

fn codec_settings(encode: &mut NV_ENC_CONFIG, codec: Codec) {
    // A união é a do codec escolhido, que o preset já preencheu.
    unsafe {
        match codec {
            Codec::H264 => {
                encode.profileGUID = H264_HIGH;
                let h264 = &mut encode.encodeCodecConfig.h264Config;
                h264.bits |= H264_REPEAT_HEADERS;
                h264.idrPeriod = NVENC_INFINITE;
                h264.entropyCodingMode = NV_ENC_H264_ENTROPY_CODING_MODE_CABAC;
                h264.adaptiveTransformMode = NV_ENC_H264_ADAPTIVE_TRANSFORM_ENABLE;
                describe_color(&mut h264.h264VUIParameters);
            }
            Codec::H265 => {
                encode.profileGUID = HEVC_MAIN;
                let hevc = &mut encode.encodeCodecConfig.hevcConfig;
                hevc.bits |= HEVC_REPEAT_HEADERS;
                hevc.idrPeriod = NVENC_INFINITE;
                describe_color(&mut hevc.hevcVUIParameters);
            }
            Codec::Av1 => {
                encode.profileGUID = AV1_MAIN;
                let av1 = &mut encode.encodeCodecConfig.av1Config;
                av1.bits |= AV1_REPEAT_HEADERS;
                av1.idrPeriod = NVENC_INFINITE;
                av1.colorPrimaries = NV_ENC_VUI_COLOR_PRIMARIES_BT709;
                av1.transferCharacteristics = NV_ENC_VUI_TRANSFER_CHARACTERISTIC_BT709;
                av1.matrixCoefficients = NV_ENC_VUI_MATRIX_COEFFS_BT709;
                av1.colorRange = 0;
            }
        }
    }
}

const NVENC_INFINITE: u32 = u32::MAX;

/// `encode`: o que `Session::preset` devolveu.
pub fn encode_config(encode: &mut NV_ENC_CONFIG, config: &Config, tuning: &Tuning) {
    encode.version = CONFIG_VER;
    encode.gopLength = NVENC_INFINITE;
    encode.frameIntervalP = 1;
    codec_settings(encode, config.codec);
    rate_control(&mut encode.rcParams, config.bitrate, config.fps, tuning);
}

pub fn set_rates(encode: &mut NV_ENC_CONFIG, bitrate: u64, fps: f64, tuning: &Tuning) {
    rate_control(&mut encode.rcParams, bitrate, fps, tuning);
}

pub fn initialize_params(config: &Config, fps: f64, tuning: &Tuning, encode: *mut NV_ENC_CONFIG) -> NV_ENC_INITIALIZE_PARAMS {
    NV_ENC_INITIALIZE_PARAMS {
        version: INITIALIZE_VER,
        encodeGUID: codec_guid(config.codec),
        presetGUID: PRESETS[tuning.preset - 1],
        encodeWidth: config.width,
        encodeHeight: config.height,
        darWidth: config.width,
        darHeight: config.height,
        frameRateNum: fps.round().max(1.0) as u32,
        frameRateDen: 1,
        enablePTD: 1,
        encodeConfig: encode,
        maxEncodeWidth: config.width,
        maxEncodeHeight: config.height,
        tuningInfo: tuning.info,
        ..Default::default()
    }
}

/// O QP que o WebRTC espera: 0–51 em H.264/H.265, 0–255 em AV1 (o NVENC já dá assim).
pub fn webrtc_qp(average: u32) -> i32 {
    average.min(255) as i32
}
