//! A ponte com o WebRTC: a tabela de funções C que o `webrtc-sys` corrigido
//! chama (patches/windows/webrtc-sys/include/livekit/external_video_encoder.h).

use std::ffi::{c_char, c_void};
use std::sync::{Arc, OnceLock};

use super::{Codec, Config, Effort, Encoded, Engine, Submit};
use crate::win::frame;
use crate::win::readback;
use crate::win::encoder::worker::Encoder;

#[repr(C)]
struct CConfig {
    codec: i32,
    width: u32,
    height: u32,
    fps: f64,
    target_bps: u64,
}

#[repr(C)]
struct CEncoded {
    id: u64,
    data: *const u8,
    size: usize,
    key: i32,
    qp: i32,
}

type OnEncoded = unsafe extern "C" fn(*mut c_void, *const CEncoded);

#[repr(C)]
struct CApi {
    codecs: extern "C" fn() -> u32,
    open: unsafe extern "C" fn(*const CConfig, *mut c_void, OnEncoded) -> *mut c_void,
    encode: unsafe extern "C" fn(*mut c_void, i32, u64, i32) -> i32,
    rates: unsafe extern "C" fn(*mut c_void, u64, f64),
    name: unsafe extern "C" fn(*mut c_void) -> *const c_char,
    close: unsafe extern "C" fn(*mut c_void),
    release_slot: extern "C" fn(i32),
    #[allow(clippy::type_complexity)]
    read_i420: unsafe extern "C" fn(i32, *mut u8, i32, *mut u8, i32, *mut u8, i32, i32, i32) -> i32,
}

extern "C" {
    fn salinha_set_encoder_api(api: *const CApi);
}

static ENGINE: OnceLock<Arc<Engine>> = OnceLock::new();

static API: CApi = CApi { codecs, open, encode, rates, name, close, release_slot, read_i420 };

/// Liga os encoders ao WebRTC. Antes da primeira conexão, uma vez por processo.
pub fn install(engine: Arc<Engine>) {
    if ENGINE.set(engine).is_ok() {
        unsafe { salinha_set_encoder_api(&API) };
    }
}

extern "C" fn codecs() -> u32 {
    ENGINE.get().map_or(0, |engine| engine.encoders.iter().fold(0, |bits, s| bits | 1 << s.codec as u32))
}

/// O objeto C++ que recebe os quadros; vive até depois do `close`.
struct Receiver {
    sink: *mut c_void,
    on_encoded: OnEncoded,
}
unsafe impl Send for Receiver {}
unsafe impl Sync for Receiver {}

impl Receiver {
    fn deliver(&self, encoded: Encoded) {
        let data = if encoded.data.is_empty() { std::ptr::null() } else { encoded.data.as_ptr() };
        let frame = CEncoded {
            id: encoded.id,
            data,
            size: encoded.data.len(),
            key: encoded.key.into(),
            qp: encoded.qp,
        };
        unsafe { (self.on_encoded)(self.sink, &frame) };
    }
}

unsafe extern "C" fn open(config: *const CConfig, sink: *mut c_void, on_encoded: OnEncoded) -> *mut c_void {
    let config = &*config;
    let (Some(engine), Some(codec)) = (ENGINE.get(), Codec::from_id(config.codec)) else {
        return std::ptr::null_mut();
    };
    let receiver = Receiver { sink, on_encoded };
    let config = Config {
        codec,
        width: config.width,
        height: config.height,
        fps: config.fps,
        bitrate: config.target_bps,
        effort: Effort::for_video(config.width, config.height, config.fps),
    };
    match Encoder::open(engine.clone(), config, Arc::new(move |encoded| receiver.deliver(encoded))) {
        Ok(encoder) => Box::into_raw(Box::new(encoder)).cast(),
        Err(error) => {
            eprintln!("encoder não abriu: {error}");
            std::ptr::null_mut()
        }
    }
}

unsafe extern "C" fn encode(encoder: *mut c_void, slot: i32, id: u64, key: i32) -> i32 {
    let Some(frame) = frame::slot(slot) else { return 1 };
    match (*encoder.cast::<Encoder>()).encode(&frame, id, key != 0) {
        Ok(Submit::Queued) => 0,
        Ok(Submit::Full) => 1,
        Err(error) => {
            eprintln!("encoder parou: {error}");
            -1
        }
    }
}

unsafe extern "C" fn rates(encoder: *mut c_void, target_bps: u64, fps: f64) {
    (*encoder.cast::<Encoder>()).rates(target_bps, fps);
}

unsafe extern "C" fn name(encoder: *mut c_void) -> *const c_char {
    (*encoder.cast::<Encoder>()).name().as_ptr()
}

unsafe extern "C" fn close(encoder: *mut c_void) {
    drop(Box::from_raw(encoder.cast::<Encoder>()));
}

extern "C" fn release_slot(slot: i32) {
    frame::release_slot(slot);
}

unsafe extern "C" fn read_i420(
    slot: i32,
    y: *mut u8,
    stride_y: i32,
    u: *mut u8,
    stride_u: i32,
    v: *mut u8,
    stride_v: i32,
    width: i32,
    height: i32,
) -> i32 {
    let (Some(engine), Some(frame)) = (ENGINE.get(), frame::slot(slot)) else { return -1 };
    let planes = [(y, stride_y), (u, stride_u), (v, stride_v)].map(|(data, stride)| (data, stride as usize));
    match readback::i420(&engine.gpu, &frame, planes, (width as u32, height as u32)) {
        Ok(()) => 0,
        Err(error) => {
            eprintln!("leitura do quadro: {error}");
            -1
        }
    }
}
