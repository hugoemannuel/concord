//! A biblioteca do driver da NVIDIA (`nvEncodeAPI64.dll`), carregada só se existir.

use std::ffi::{c_char, c_void, CStr};
use std::sync::OnceLock;

use windows::core::{s, w};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};

use super::sys::*;

pub type Status = i32;
pub const NEED_MORE_INPUT: Status = 17;

/// As funções que usamos, na posição da tabela `NV_ENCODE_API_FUNCTION_LIST`.
/// As outras ficam como ponteiros sem tipo, só para manter o lugar.
#[repr(C)]
struct Table {
    version: u32,
    reserved: u32,
    _open: *const c_void,
    get_encode_guid_count: unsafe extern "system" fn(*mut c_void, *mut u32) -> Status,
    _profiles: [*const c_void; 2],
    get_encode_guids: unsafe extern "system" fn(*mut c_void, *mut GUID, u32, *mut u32) -> Status,
    _formats: [*const c_void; 2],
    get_encode_caps: unsafe extern "system" fn(*mut c_void, GUID, *mut NV_ENC_CAPS_PARAM, *mut i32) -> Status,
    _presets: [*const c_void; 3],
    initialize_encoder: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_INITIALIZE_PARAMS) -> Status,
    _input_buffers: [*const c_void; 2],
    create_bitstream_buffer: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_CREATE_BITSTREAM_BUFFER) -> Status,
    destroy_bitstream_buffer: unsafe extern "system" fn(*mut c_void, NV_ENC_OUTPUT_PTR) -> Status,
    encode_picture: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_PIC_PARAMS) -> Status,
    lock_bitstream: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_LOCK_BITSTREAM) -> Status,
    unlock_bitstream: unsafe extern "system" fn(*mut c_void, NV_ENC_OUTPUT_PTR) -> Status,
    _lock_input: [*const c_void; 2],
    _stats: [*const c_void; 2],
    _events: [*const c_void; 2],
    map_input_resource: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_MAP_INPUT_RESOURCE) -> Status,
    unmap_input_resource: unsafe extern "system" fn(*mut c_void, NV_ENC_INPUT_PTR) -> Status,
    destroy_encoder: unsafe extern "system" fn(*mut c_void) -> Status,
    _invalidate: *const c_void,
    open_encode_session_ex:
        unsafe extern "system" fn(*mut NV_ENC_OPEN_ENCODE_SESSION_EX_PARAMS, *mut *mut c_void) -> Status,
    register_resource: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_REGISTER_RESOURCE) -> Status,
    unregister_resource: unsafe extern "system" fn(*mut c_void, NV_ENC_REGISTERED_PTR) -> Status,
    reconfigure_encoder: unsafe extern "system" fn(*mut c_void, *mut NV_ENC_RECONFIGURE_PARAMS) -> Status,
    _reserved1: *const c_void,
    _motion: [*const c_void; 3],
    get_last_error_string: unsafe extern "system" fn(*mut c_void) -> *const c_char,
    _cuda_streams: *const c_void,
    get_encode_preset_config_ex:
        unsafe extern "system" fn(*mut c_void, GUID, GUID, NV_ENC_TUNING_INFO, *mut NV_ENC_PRESET_CONFIG) -> Status,
    _sequence_ex: *const c_void,
    _reserved2: [*const c_void; 277],
}

pub struct Api(Table);
// A tabela é só leitura e as funções do driver aceitam qualquer thread.
unsafe impl Send for Api {}
unsafe impl Sync for Api {}

const MAJOR: u32 = 12;
const MINOR: u32 = 0;
pub const API_VERSION: u32 = MAJOR | (MINOR << 24);

const fn version(n: u32) -> u32 {
    API_VERSION | (n << 16) | (0x7 << 28)
}
/// As estruturas grandes levam também o bit 31.
const BIG: u32 = 1 << 31;
pub const CAPS_VER: u32 = version(1);
pub const CREATE_BITSTREAM_VER: u32 = version(1);
pub const RC_VER: u32 = version(1);
pub const CONFIG_VER: u32 = version(8) | BIG;
pub const INITIALIZE_VER: u32 = version(5) | BIG;
pub const RECONFIGURE_VER: u32 = version(1) | BIG;
pub const PRESET_CONFIG_VER: u32 = version(4) | BIG;
pub const PIC_VER: u32 = version(6) | BIG;
pub const LOCK_BITSTREAM_VER: u32 = version(2);
pub const MAP_VER: u32 = version(4);
pub const REGISTER_VER: u32 = version(4);
pub const OPEN_VER: u32 = version(1);
const TABLE_VER: u32 = version(2);

fn load() -> Option<Api> {
    type MaxVersion = unsafe extern "system" fn(*mut u32) -> Status;
    type CreateInstance = unsafe extern "system" fn(*mut c_void) -> Status;
    unsafe {
        let dll = LoadLibraryExW(w!("nvEncodeAPI64.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).ok()?;
        let max: MaxVersion = std::mem::transmute(GetProcAddress(dll, s!("NvEncodeAPIGetMaxSupportedVersion"))?);
        let create: CreateInstance = std::mem::transmute(GetProcAddress(dll, s!("NvEncodeAPICreateInstance"))?);
        let mut supported = 0u32;
        if max(&mut supported) != 0 || supported < (MAJOR << 4 | MINOR) {
            note!("nvenc: driver antigo (API {}.{})", supported >> 4, supported & 15);
            return None;
        }
        let mut table = Box::new(std::mem::MaybeUninit::<Table>::zeroed());
        (*table.as_mut_ptr().cast::<[u32; 2]>())[0] = TABLE_VER;
        if create(table.as_mut_ptr().cast()) != 0 {
            return None;
        }
        // A estrutura começa zerada; se o driver não preencheu alguma das
        // funções que usamos, ler como `fn` seria inválido: confere antes.
        let words = std::slice::from_raw_parts(table.as_ptr().cast::<usize>(), 42);
        const USED: [usize; 18] = [2, 5, 8, 12, 15, 16, 17, 18, 19, 26, 27, 28, 30, 31, 32, 33, 38, 40];
        if USED.iter().any(|&i| words[i] == 0) {
            return None;
        }
        Some(Api(table.assume_init_read()))
    }
}

pub fn api() -> Option<&'static Api> {
    static API: OnceLock<Option<Api>> = OnceLock::new();
    API.get_or_init(load).as_ref()
}

/// `NV_ENC_ERR_INVALID_VERSION`.
const INVALID_VERSION: Status = 15;

/// Uma sessão do encoder; fecha ao soltar.
pub struct Session {
    api: &'static Api,
    handle: *mut c_void,
}
unsafe impl Send for Session {}
unsafe impl Sync for Session {}

pub type Result<T> = std::result::Result<T, String>;

impl Session {
    /// `device`: o `ID3D11Device` (ponteiro cru), vivo enquanto a sessão existir.
    pub fn open(device: *mut c_void) -> Result<Self> {
        let api = api().ok_or("nvenc indisponível")?;
        match Self::try_open(api, device) {
            // O encoder da NVIDIA no Media Foundation, aberto neste processo, troca a versão
            // que o driver guarda dele, e nem fechado a devolve. Pedir a tabela de novo devolve.
            Err(INVALID_VERSION) if load().is_some() => Self::try_open(api, device),
            opened => opened,
        }
        .map_err(|status| format!("nvenc: abrir sessão falhou ({status})"))
    }

    fn try_open(api: &'static Api, device: *mut c_void) -> std::result::Result<Self, Status> {
        let mut params = NV_ENC_OPEN_ENCODE_SESSION_EX_PARAMS {
            version: OPEN_VER,
            deviceType: NV_ENC_DEVICE_TYPE_DIRECTX,
            device,
            apiVersion: API_VERSION,
            ..Default::default()
        };
        let mut handle = std::ptr::null_mut();
        let status = unsafe { (api.0.open_encode_session_ex)(&mut params, &mut handle) };
        let session = Self { api, handle };
        if status != 0 {
            // Mesmo com erro, a sessão aberta pela metade precisa ser fechada (guia da API).
            return Err(status);
        }
        Ok(session)
    }

    fn check(&self, what: &str, status: Status) -> Result<()> {
        if status == 0 {
            return Ok(());
        }
        let text = unsafe {
            let text = (self.api.0.get_last_error_string)(self.handle);
            if text.is_null() { "".into() } else { CStr::from_ptr(text).to_string_lossy() }
        };
        Err(format!("nvenc: {what} falhou ({status}) {text}"))
    }

    pub fn codecs(&self) -> Result<Vec<GUID>> {
        let mut count = 0;
        self.check("contar codecs", unsafe { (self.api.0.get_encode_guid_count)(self.handle, &mut count) })?;
        let mut guids = vec![GUID::default(); count as usize];
        let mut written = 0;
        self.check("listar codecs", unsafe {
            (self.api.0.get_encode_guids)(self.handle, guids.as_mut_ptr(), count, &mut written)
        })?;
        guids.truncate(written as usize);
        Ok(guids)
    }

    pub fn cap(&self, codec: GUID, cap: NV_ENC_CAPS) -> i32 {
        let mut param = NV_ENC_CAPS_PARAM { version: CAPS_VER, capsToQuery: cap, ..Default::default() };
        let mut value = 0;
        let status = unsafe { (self.api.0.get_encode_caps)(self.handle, codec, &mut param, &mut value) };
        if status == 0 { value } else { 0 }
    }

    pub fn preset(&self, codec: GUID, preset: GUID, tuning: NV_ENC_TUNING_INFO) -> Result<Box<NV_ENC_CONFIG>> {
        let mut config = Box::new(NV_ENC_PRESET_CONFIG { version: PRESET_CONFIG_VER, ..Default::default() });
        config.presetCfg.version = CONFIG_VER;
        self.check("ler o preset", unsafe {
            (self.api.0.get_encode_preset_config_ex)(self.handle, codec, preset, tuning, &mut *config)
        })?;
        Ok(Box::new(config.presetCfg))
    }

    pub fn initialize(&self, params: &mut NV_ENC_INITIALIZE_PARAMS) -> Result<()> {
        self.check("iniciar", unsafe { (self.api.0.initialize_encoder)(self.handle, params) })
    }

    pub fn reconfigure(&self, params: &mut NV_ENC_RECONFIGURE_PARAMS) -> Result<()> {
        self.check("reconfigurar", unsafe { (self.api.0.reconfigure_encoder)(self.handle, params) })
    }

    pub fn create_bitstream(&self) -> Result<NV_ENC_OUTPUT_PTR> {
        let mut params = NV_ENC_CREATE_BITSTREAM_BUFFER { version: CREATE_BITSTREAM_VER, ..Default::default() };
        self.check("criar saída", unsafe { (self.api.0.create_bitstream_buffer)(self.handle, &mut params) })?;
        Ok(params.bitstreamBuffer)
    }

    pub fn destroy_bitstream(&self, buffer: NV_ENC_OUTPUT_PTR) {
        unsafe { (self.api.0.destroy_bitstream_buffer)(self.handle, buffer) };
    }

    /// Registra uma textura NV12 do mesmo dispositivo.
    pub fn register(&self, texture: *mut c_void, width: u32, height: u32) -> Result<NV_ENC_REGISTERED_PTR> {
        let mut params = NV_ENC_REGISTER_RESOURCE {
            version: REGISTER_VER,
            resourceType: NV_ENC_INPUT_RESOURCE_TYPE_DIRECTX,
            width,
            height,
            resourceToRegister: texture,
            bufferFormat: NV_ENC_BUFFER_FORMAT_NV12,
            bufferUsage: NV_ENC_INPUT_IMAGE,
            ..Default::default()
        };
        self.check("registrar textura", unsafe { (self.api.0.register_resource)(self.handle, &mut params) })?;
        Ok(params.registeredResource)
    }

    pub fn unregister(&self, resource: NV_ENC_REGISTERED_PTR) {
        unsafe { (self.api.0.unregister_resource)(self.handle, resource) };
    }

    pub fn map(&self, resource: NV_ENC_REGISTERED_PTR) -> Result<NV_ENC_INPUT_PTR> {
        let mut params =
            NV_ENC_MAP_INPUT_RESOURCE { version: MAP_VER, registeredResource: resource, ..Default::default() };
        self.check("mapear textura", unsafe { (self.api.0.map_input_resource)(self.handle, &mut params) })?;
        Ok(params.mappedResource)
    }

    pub fn unmap(&self, input: NV_ENC_INPUT_PTR) {
        unsafe { (self.api.0.unmap_input_resource)(self.handle, input) };
    }

    pub fn encode(&self, params: &mut NV_ENC_PIC_PARAMS) -> Result<()> {
        match unsafe { (self.api.0.encode_picture)(self.handle, params) } {
            NEED_MORE_INPUT => Ok(()),
            status => self.check("codificar", status),
        }
    }

    /// Espera o quadro sair e entrega os bytes (válidos só dentro de `read`), se
    /// é quadro-chave e o QP médio.
    pub fn read<T>(&self, buffer: NV_ENC_OUTPUT_PTR, read: impl FnOnce(&[u8], bool, u32) -> T) -> Result<T> {
        let mut params =
            NV_ENC_LOCK_BITSTREAM { version: LOCK_BITSTREAM_VER, outputBitstream: buffer, ..Default::default() };
        self.check("ler a saída", unsafe { (self.api.0.lock_bitstream)(self.handle, &mut params) })?;
        let data = unsafe {
            std::slice::from_raw_parts(params.bitstreamBufferPtr.cast::<u8>(), params.bitstreamSizeInBytes as usize)
        };
        let key = matches!(params.pictureType, NV_ENC_PIC_TYPE_IDR | NV_ENC_PIC_TYPE_I);
        let result = read(data, key, params.frameAvgQP);
        unsafe { (self.api.0.unlock_bitstream)(self.handle, buffer) };
        Ok(result)
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        if !self.handle.is_null() {
            unsafe { (self.api.0.destroy_encoder)(self.handle) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A ordem da tabela vem do cabeçalho da NVIDIA: um campo fora do lugar
    /// chamaria a função errada do driver.
    #[test]
    fn posicoes_da_tabela_do_driver() {
        let word = |offset: usize| offset / 8;
        assert_eq!(word(std::mem::offset_of!(Table, get_encode_caps)), 8);
        assert_eq!(word(std::mem::offset_of!(Table, initialize_encoder)), 12);
        assert_eq!(word(std::mem::offset_of!(Table, encode_picture)), 17);
        assert_eq!(word(std::mem::offset_of!(Table, map_input_resource)), 26);
        assert_eq!(word(std::mem::offset_of!(Table, open_encode_session_ex)), 30);
        assert_eq!(word(std::mem::offset_of!(Table, reconfigure_encoder)), 33);
        assert_eq!(word(std::mem::offset_of!(Table, get_last_error_string)), 38);
        assert_eq!(word(std::mem::offset_of!(Table, get_encode_preset_config_ex)), 40);
    }
}
