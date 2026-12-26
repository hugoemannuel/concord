//! A ponte com o WebRTC: a tabela de funções C que o `webrtc-sys` corrigido
//! chama (patches/windows/webrtc-sys/include/livekit/external_video_encoder.h).

use std::ffi::{c_char, c_void, CStr};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex, OnceLock};

use super::role::Role;
use super::{Codec, Config, Encoded, Engine, Submit, Working};
use crate::win::frame::{self, Crop};
use crate::win::freeze;
use crate::win::readback::{self, Staging};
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
    encode: unsafe extern "C" fn(*mut c_void, i32, *const Crop, u64, i32) -> i32,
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

struct Bridge {
    engine: Arc<Engine>,
    /// Um encoder não abriu ou parou. O WebRTC não abre outro do mesmo codec: a live
    /// seguiria sem imagem, então quem a conduz precisa saber.
    broken: Box<dyn Fn(String) + Send + Sync>,
    /// A placa largou a reserva em H.264: ela segue pelo processador.
    backup_lost: Box<dyn Fn() + Send + Sync>,
    /// Só no codificador do processador: a cópia do quadro na memória.
    staging: Mutex<Option<Staging>>,
}

static BRIDGE: OnceLock<Bridge> = OnceLock::new();

/// Avisa a sessão de que a live não tem mais como sair por aqui.
pub fn broken(message: String) {
    note!("{message}");
    if let Some(bridge) = BRIDGE.get() {
        (bridge.broken)(message);
    }
}

static API: CApi = CApi { codecs, open, encode, rates, name, close, release_slot, read_i420 };

/// Liga os encoders ao WebRTC. Antes da primeira conexão, uma vez por processo.
pub fn install(
    engine: Arc<Engine>,
    broken: impl Fn(String) + Send + Sync + 'static,
    backup_lost: impl Fn() + Send + Sync + 'static,
) {
    let (broken, backup_lost) = (Box::new(broken), Box::new(backup_lost));
    let bridge = Bridge { engine, broken, backup_lost, staging: Mutex::default() };
    if BRIDGE.set(bridge).is_ok() {
        unsafe { salinha_set_encoder_api(&API) };
    }
}

/// O que a placa codifica nesta live; vazio até o ensaio.
static WORKS: Mutex<Option<Working>> = Mutex::new(None);

fn works() -> Option<Working> {
    *WORKS.lock().unwrap_or_else(|e| e.into_inner())
}

fn bits(codecs: impl IntoIterator<Item = Codec>) -> u32 {
    codecs.into_iter().fold(0, |bits, codec| bits | 1 << codec as u32)
}

/// Depois do ensaio: o codec que não teve lugar na placa vai direto pelo processador. Sem
/// isto o WebRTC tentaria a placa primeiro, e a recusa dela encerraria a live.
pub fn limit_to(works: &Working) {
    *WORKS.lock().unwrap_or_else(|e| e.into_inner()) = Some(*works);
}

fn room(works: &Working) -> u32 {
    bits(works.codec.into_iter().chain(works.backup.then_some(Codec::H264)))
}

/// O WebRTC lê uma vez para negociar e de novo ao abrir cada encoder.
extern "C" fn codecs() -> u32 {
    let room = works().map_or(u32::MAX, |works| room(&works));
    BRIDGE.get().map_or(0, |bridge| bits(bridge.engine.encoders.iter().map(|s| s.codec)) & room)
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

/// As respostas do `encode` (external_video_encoder.h).
const ACCEPTED: i32 = 0;
const DROPPED: i32 = 1;
const DEAD: i32 = -1;
const TO_SOFTWARE: i32 = -2;

/// Quadros seguidos que só a camada de 720p recebeu, já sem encoder. Com todos nela o servidor
/// manda parar a principal, e ninguém mais teria imagem.
struct Unseen(AtomicU32);

static UNSEEN: Unseen = Unseen(AtomicU32::new(0));

impl Unseen {
    /// 1 s da camada de 720p. Em quadros, e não em tempo: com a tela parada quase não há o que mostrar.
    const MAX: u32 = 30;

    /// A principal está saindo.
    fn main_frame(&self) {
        self.0.store(0, Ordering::Relaxed);
    }

    /// Mais um quadro perdido. `true` uma vez, quando a live está mesmo sem imagem.
    fn lost_frame(&self) -> bool {
        self.0.fetch_add(1, Ordering::Relaxed) + 1 == Self::MAX
    }
}

/// Um encoder da live, como o WebRTC o vê.
pub(super) struct Layer {
    /// Vazio = não abriu e a live segue sem ele.
    encoder: Option<Encoder>,
    role: Role,
    /// Parou de vez: os quadros dele são descartados.
    over: AtomicBool,
}

impl Layer {
    pub(super) fn new(encoder: Option<Encoder>, role: Role) -> Self {
        Self { encoder, role, over: AtomicBool::new(false) }
    }

    fn running(&self) -> Option<&Encoder> {
        self.encoder.as_ref().filter(|_| !self.over.load(Ordering::Relaxed))
    }

    /// Um quadro para o encoder que já não existe.
    fn missing(&self) -> i32 {
        if self.role == Role::Low && UNSEEN.lost_frame() {
            broken("só a camada de 720p era vista, e ela parou".into());
            return DEAD;
        }
        DROPPED
    }

    /// Este encoder parou. O que responder ao WebRTC.
    fn fail(&self, encoder: &Encoder, error: String) -> i32 {
        if self.role == Role::Main {
            broken(format!("encoder parou: {error}"));
            return DEAD;
        }
        note!("encoder parou, e a live segue sem ele ({:?}): {error}", self.role);
        self.over.store(true, Ordering::Relaxed);
        encoder.shut();
        if self.role == Role::Low {
            return DROPPED;
        }
        backup_lost();
        TO_SOFTWARE
    }
}

fn backup_lost() {
    if let Some(bridge) = BRIDGE.get() {
        (bridge.backup_lost)();
    }
}

unsafe extern "C" fn open(config: *const CConfig, sink: *mut c_void, on_encoded: OnEncoded) -> *mut c_void {
    let _call = freeze::call();
    let config = &*config;
    let (Some(bridge), Some(codec)) = (BRIDGE.get(), Codec::from_id(config.codec)) else {
        return std::ptr::null_mut();
    };
    let receiver = Receiver { sink, on_encoded };
    let config = Config::new(codec, (config.width, config.height), config.fps, config.target_bps);
    let works = works();
    let role = config.role(works);
    // Já perdida (ou sem lugar desde o começo): direto para o processador.
    if role == Role::Backup && works.is_some_and(|works| !works.backup) {
        return std::ptr::null_mut();
    }
    let encoder = Encoder::open(bridge.engine.clone(), config, Arc::new(move |encoded| receiver.deliver(encoded)));
    let encoder = match (encoder, role) {
        (Ok(encoder), _) => Some(encoder),
        (Err(error), Role::Main) => {
            broken(format!("encoder não abriu ({config:?}): {error}"));
            return std::ptr::null_mut();
        }
        (Err(error), role) => {
            note!("encoder não abriu, e a live segue sem ele ({role:?}): {error}");
            None
        }
    };
    if encoder.is_none() && role == Role::Backup {
        backup_lost();
        return std::ptr::null_mut();
    }
    Box::into_raw(Box::new(Layer::new(encoder, role))).cast()
}

pub(super) unsafe extern "C" fn encode(layer: *mut c_void, slot: i32, crop: *const Crop, id: u64, key: i32) -> i32 {
    let layer = &*layer.cast::<Layer>();
    if layer.role == Role::Main {
        UNSEEN.main_frame();
    }
    let Some(frame) = frame::slot(slot) else { return DROPPED };
    let Some(encoder) = layer.running() else { return layer.missing() };
    let _call = freeze::call();
    match encoder.encode(&frame, *crop, id, key != 0) {
        Ok(Submit::Queued) => ACCEPTED,
        Ok(Submit::Full) => DROPPED,
        Err(error) => layer.fail(encoder, error),
    }
}

pub(super) unsafe extern "C" fn rates(layer: *mut c_void, target_bps: u64, fps: f64) {
    let _call = freeze::call();
    if let Some(encoder) = (*layer.cast::<Layer>()).running() {
        encoder.rates(target_bps, fps);
    }
}

unsafe extern "C" fn name(layer: *mut c_void) -> *const c_char {
    let none: &'static CStr = c"nenhum";
    (*layer.cast::<Layer>()).encoder.as_ref().map_or(none, Encoder::name).as_ptr()
}

pub(super) unsafe extern "C" fn close(layer: *mut c_void) {
    let _call = freeze::call();
    drop(Box::from_raw(layer.cast::<Layer>()));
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
    let (Some(bridge), Some(frame)) = (BRIDGE.get(), frame::slot(slot)) else { return -1 };
    let _call = freeze::call();
    let planes = [(y, stride_y), (u, stride_u), (v, stride_v)].map(|(data, stride)| (data, stride as usize));
    let mut staging = bridge.staging.lock().unwrap_or_else(|e| e.into_inner());
    match readback::i420(&bridge.engine.gpu, &mut staging, &frame, planes, (width as u32, height as u32)) {
        Ok(()) => 0,
        Err(error) => {
            note!("leitura do quadro: {error}");
            -1
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Regressão: a reserva sem lugar na placa tentava abrir nela e derrubava a live.
    #[test]
    fn codec_sem_lugar_na_placa_nao_e_oferecido_por_ela() {
        let works = |codec, backup| Working { codec, backup, ..Working::NONE };
        assert_eq!(room(&works(Some(Codec::H265), true)), bits([Codec::H265, Codec::H264]));
        assert_eq!(room(&works(Some(Codec::H265), false)), bits([Codec::H265]));
        assert_eq!(room(&works(Some(Codec::H264), false)), bits([Codec::H264]));
        assert_eq!(room(&works(None, false)), 0);
    }

    #[test]
    fn sem_imagem_so_quando_a_principal_nao_sai() {
        let unseen = Unseen(AtomicU32::new(0));
        let lose = |frames: u32| (0..frames).filter(|_| unseen.lost_frame()).count();
        for _ in 0..10 {
            assert_eq!(lose(29), 0, "com a principal saindo, quem via a de 720p passa para ela");
            unseen.main_frame();
        }
        assert_eq!(lose(29), 0);
        assert_eq!(lose(31), 1, "avisa uma vez só");
    }
}
