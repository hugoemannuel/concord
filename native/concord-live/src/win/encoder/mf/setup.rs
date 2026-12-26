//! Achar, abrir e ajustar um encoder do Media Foundation.

use std::sync::OnceLock;

use windows::core::{w, Interface, Result, GUID, PWSTR};
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::{CoIncrementMTAUsage, CoTaskMemFree};
use windows::Win32::System::LibraryLoader::{LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};
use windows::Win32::System::Variant::VARIANT;

use crate::win::encoder::{Api, Codec, Config, Effort, Support, BEST_FIRST, SIZES};
use crate::win::gpu::{Adapter, Gpu};

/// Maior tamanho por codec que as placas atuais aceitam. O de cada placa só se sabe
/// abrindo um encoder (`largest`).
fn max_size(codec: Codec) -> (u32, u32) {
    match codec {
        Codec::H264 => (4096, 2304),
        Codec::H265 | Codec::Av1 => (8192, 4320),
    }
}

fn subtype(codec: Codec) -> GUID {
    match codec {
        Codec::H264 => MFVideoFormat_H264,
        Codec::H265 => MFVideoFormat_HEVC,
        Codec::Av1 => MFVideoFormat_AV1,
    }
}

fn start_media_foundation() -> bool {
    static STARTED: OnceLock<bool> = OnceLock::new();
    *STARTED.get_or_init(|| unsafe {
        // Carga adiada (construir-windows.mjs): chamar sem a DLL derrubaria o processo.
        if LoadLibraryExW(w!("mfplat.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).is_err() {
            return false;
        }
        // As threads do WebRTC não iniciam o COM: isto vale para o processo todo.
        CoIncrementMTAUsage().is_ok() && MFStartup(MF_VERSION, MFSTARTUP_LITE).is_ok()
    })
}

/// Os encoders de um codec instalados para esta placa.
fn encoders(adapter: &Adapter, codec: Codec) -> Result<Vec<IMFActivate>> {
    if !start_media_foundation() {
        return Ok(Vec::new());
    }
    let output = MFT_REGISTER_TYPE_INFO { guidMajorType: MFMediaType_Video, guidSubtype: subtype(codec) };
    unsafe {
        let mut attributes = None;
        MFCreateAttributes(&mut attributes, 1)?;
        let attributes: IMFAttributes = attributes.expect("atributos");
        let luid = std::slice::from_raw_parts((&raw const adapter.luid).cast::<u8>(), size_of_val(&adapter.luid));
        attributes.SetBlob(&MFT_ENUM_ADAPTER_LUID, luid)?;
        let (mut list, mut count) = (std::ptr::null_mut(), 0);
        MFTEnum2(
            MFT_CATEGORY_VIDEO_ENCODER,
            MFT_ENUM_FLAG_HARDWARE | MFT_ENUM_FLAG_SORTANDFILTER,
            None,
            Some(&output),
            &attributes,
            &mut list,
            &mut count,
        )?;
        if list.is_null() {
            return Ok(Vec::new());
        }
        let found = std::slice::from_raw_parts_mut(list, count as usize).iter_mut().filter_map(Option::take).collect();
        CoTaskMemFree(Some(list.cast()));
        Ok(found)
    }
}

fn friendly_name(activate: &IMFActivate) -> Option<String> {
    let (mut text, mut length) = (PWSTR::null(), 0);
    unsafe {
        activate.GetAllocatedString(&MFT_FRIENDLY_NAME_Attribute, &mut text, &mut length).ok()?;
        let name = text.to_string().ok();
        CoTaskMemFree(Some(text.0.cast()));
        name
    }
}

pub fn supported(adapter: &Adapter) -> Vec<Support> {
    BEST_FIRST
        .into_iter()
        .filter_map(|codec| {
            let activate = encoders(adapter, codec).ok()?.into_iter().next()?;
            let name = friendly_name(&activate).unwrap_or_else(|| super::name(codec).to_string_lossy().into_owned());
            Some(Support { codec, api: Api::Mf, name, max: max_size(codec) })
        })
        .collect()
}

/// Até onde esta placa vai mesmo, abrindo um encoder de cada tamanho: perguntar
/// (`MFT_SET_TYPE_TEST_ONLY`) não serve, o da NVIDIA diz que sim até para o que recusa.
pub fn largest(gpu: &Gpu, codec: Codec) -> Option<(u32, u32)> {
    SIZES.into_iter().find(|&size| {
        let opened = create(gpu, &Config::new(codec, size, 60.0, 8_000_000));
        opened.map(|ready| shut_down(&ready.transform)).is_ok()
    })
}

pub fn shut_down(transform: &IMFTransform) {
    if let Ok(shutdown) = transform.cast::<IMFShutdown>() {
        let _ = unsafe { shutdown.Shutdown() };
    }
}

pub struct Ready {
    pub transform: IMFTransform,
    pub codec_api: ICodecAPI,
    pub headers: Vec<u8>,
}

pub fn create(gpu: &Gpu, config: &Config) -> Result<Ready> {
    let activate =
        encoders(&gpu.adapter, config.codec)?.into_iter().next().ok_or(windows::core::Error::from(MF_E_NOT_FOUND))?;
    unsafe {
        let transform: IMFTransform = activate.ActivateObject()?;
        // Encoder da placa é assíncrono e só anda depois de destravado.
        let attributes = transform.GetAttributes()?;
        attributes.SetUINT32(&MF_TRANSFORM_ASYNC_UNLOCK, 1)?;
        let _ = attributes.SetUINT32(&MF_LOW_LATENCY, 1);
        let (mut token, mut manager) = (0, None);
        MFCreateDXGIDeviceManager(&mut token, &mut manager)?;
        let manager: IMFDXGIDeviceManager = manager.expect("gerenciador");
        manager.ResetDevice(&gpu.device, token)?;
        transform.ProcessMessage(MFT_MESSAGE_SET_D3D_MANAGER, manager.as_raw() as usize)?;
        // Os ajustes vêm antes dos formatos: depois deles o encoder da NVIDIA ignora
        // o tamanho do GOP e solta um quadro-chave por segundo.
        let codec_api: ICodecAPI = transform.cast()?;
        tune(&codec_api, config)?;
        // A saída antes da entrada: é ela que define o que o encoder aceita.
        transform.SetOutputType(0, &output_type(config)?, 0)?;
        transform.SetInputType(0, &input_type(config)?, 0)?;
        let headers = transform.GetOutputCurrentType(0).map(|kind| sequence_header(&kind)).unwrap_or_default();
        Ok(Ready { transform, codec_api, headers })
    }
}

fn pair(high: u32, low: u32) -> u64 {
    u64::from(high) << 32 | u64::from(low)
}

fn media_type(config: &Config, subtype: &GUID) -> Result<IMFMediaType> {
    unsafe {
        let kind = MFCreateMediaType()?;
        kind.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
        kind.SetGUID(&MF_MT_SUBTYPE, subtype)?;
        kind.SetUINT64(&MF_MT_FRAME_SIZE, pair(config.width, config.height))?;
        kind.SetUINT64(&MF_MT_FRAME_RATE, pair(config.fps.round().max(1.0) as u32, 1))?;
        kind.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, pair(1, 1))?;
        kind.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32)?;
        kind.SetUINT32(&MF_MT_VIDEO_PRIMARIES, MFVideoPrimaries_BT709.0 as u32)?;
        kind.SetUINT32(&MF_MT_TRANSFER_FUNCTION, MFVideoTransFunc_709.0 as u32)?;
        kind.SetUINT32(&MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT709.0 as u32)?;
        kind.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235.0 as u32)?;
        Ok(kind)
    }
}

fn output_type(config: &Config) -> Result<IMFMediaType> {
    let kind = media_type(config, &subtype(config.codec))?;
    let profile = match config.codec {
        Codec::H264 => eAVEncH264VProfile_High.0,
        Codec::H265 => eAVEncH265VProfile_Main_420_8.0,
        Codec::Av1 => eAVEncAV1VProfile_Main_420_8.0,
    };
    unsafe {
        kind.SetUINT32(&MF_MT_AVG_BITRATE, bits(config.bitrate))?;
        kind.SetUINT32(&MF_MT_MAX_KEYFRAME_SPACING, GOP)?;
        kind.SetUINT32(&MF_MT_MPEG2_PROFILE, profile as u32)?;
    }
    Ok(kind)
}

fn input_type(config: &Config) -> Result<IMFMediaType> {
    media_type(config, &MFVideoFormat_NV12)
}

fn bits(bitrate: u64) -> u32 {
    bitrate.min(u32::MAX.into()) as u32
}

/// Um quadro-chave por este tanto de quadros. Infinito não existe aqui; é o
/// valor do Chromium, que roda em todas as placas (50 s a 60 fps).
const GOP: u32 = 3000;
/// O balde de bits, em quadros: folga para uma cena nova sem estourar a rede.
const BUFFER_FRAMES: f64 = 8.0;

/// 0 = o mais rápido, 100 = o melhor.
fn quality_vs_speed(config: &Config) -> u32 {
    match config.effort {
        Effort::Quality => 50,
        Effort::Fast => 0,
    }
}

fn tune(api: &ICodecAPI, config: &Config) -> Result<()> {
    // Sem controle de banda a live não serve; o resto cada fabricante aceita ou não.
    set(api, &CODECAPI_AVEncCommonRateControlMode, (eAVEncCommonRateControlMode_CBR.0 as u32).into())?;
    set_bitrate(api, config.bitrate, config.fps)?;
    let optional: [(&GUID, VARIANT); 4] = [
        (&CODECAPI_AVLowLatencyMode, true.into()),
        (&CODECAPI_AVEncMPVGOPSize, GOP.into()),
        (&CODECAPI_AVEncMPVDefaultBPictureCount, 0u32.into()),
        (&CODECAPI_AVEncCommonQualityVsSpeed, quality_vs_speed(config).into()),
    ];
    for (setting, value) in optional {
        if let Err(error) = set(api, setting, value) {
            note!("media foundation: ajuste recusado ({setting:?}): {error}");
        }
    }
    Ok(())
}

fn set(api: &ICodecAPI, setting: &GUID, value: VARIANT) -> Result<()> {
    unsafe { api.SetValue(setting, &value) }
}

pub fn set_bitrate(api: &ICodecAPI, bitrate: u64, fps: f64) -> Result<()> {
    set(api, &CODECAPI_AVEncCommonMeanBitRate, bits(bitrate).into())?;
    let buffer = (bitrate as f64 / fps.max(1.0) * BUFFER_FRAMES) as u32;
    let _ = set(api, &CODECAPI_AVEncCommonBufferSize, buffer.into());
    Ok(())
}

fn sequence_header(kind: &IMFMediaType) -> Vec<u8> {
    unsafe {
        let Ok(size) = kind.GetBlobSize(&MF_MT_MPEG_SEQUENCE_HEADER) else { return Vec::new() };
        let mut data = vec![0; size as usize];
        match kind.GetBlob(&MF_MT_MPEG_SEQUENCE_HEADER, &mut data, None) {
            Ok(()) => data,
            Err(_) => Vec::new(),
        }
    }
}
