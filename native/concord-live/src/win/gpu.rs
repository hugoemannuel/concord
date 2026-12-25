//! A placa de vídeo usada pela live: um dispositivo D3D11 só para captura,
//! conversão e encoder, assim o quadro nunca sai da memória dela.

use std::sync::{Mutex, MutexGuard};

use windows::core::{Interface, Result};
use windows::Win32::Foundation::{HMODULE, LUID};
use windows::Win32::Graphics::Direct3D::{D3D_DRIVER_TYPE_UNKNOWN, D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_11_1};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::*;
use windows::Win32::Graphics::Gdi::HMONITOR;

pub const VENDOR_NVIDIA: u32 = 0x10de;
/// "Microsoft Basic Render Driver": o desenho feito pelo processador.
const VENDOR_MICROSOFT: u32 = 0x1414;

#[derive(Clone)]
pub struct Adapter {
    pub dxgi: IDXGIAdapter1,
    pub luid: LUID,
    pub vendor: u32,
}

impl Adapter {
    fn new(dxgi: IDXGIAdapter1) -> Result<Self> {
        let desc = unsafe { dxgi.GetDesc1()? };
        Ok(Self { dxgi, luid: desc.AdapterLuid, vendor: desc.VendorId })
    }

    fn drives(&self, monitor: HMONITOR) -> bool {
        (0..).map_while(|i| unsafe { self.dxgi.EnumOutputs(i).ok() }).any(|output| {
            unsafe { output.GetDesc() }.is_ok_and(|desc| desc.Monitor == monitor)
        })
    }
}

/// As placas da máquina: a do monitor transmitido primeiro (sem cópia entre placas).
pub fn adapters(monitor: Option<HMONITOR>) -> Vec<Adapter> {
    let Ok(factory) = (unsafe { CreateDXGIFactory1::<IDXGIFactory1>() }) else { return Vec::new() };
    let mut found: Vec<Adapter> = (0..)
        .map_while(|i| unsafe { factory.EnumAdapters1(i).ok() })
        .filter_map(|adapter| Adapter::new(adapter).ok())
        .collect();
    // Só a do processador (máquina virtual, sem driver): melhor que nada.
    if found.iter().any(|a| a.vendor != VENDOR_MICROSOFT) {
        found.retain(|a| a.vendor != VENDOR_MICROSOFT);
    }
    if let Some(monitor) = monitor {
        found.sort_by_key(|a| !a.drives(monitor));
    }
    found
}

pub struct Gpu {
    pub adapter: Adapter,
    pub device: ID3D11Device,
    /// Quem desenha segura o contexto do começo ao fim (estado + desenho).
    context: Mutex<ID3D11DeviceContext>,
}
// O dispositivo é criado com proteção de threads (SetMultithreadProtected).
unsafe impl Send for Gpu {}
unsafe impl Sync for Gpu {}

impl Gpu {
    pub fn new(adapter: Adapter) -> Result<Self> {
        let (mut device, mut context) = (None, None);
        unsafe {
            D3D11CreateDevice(
                &adapter.dxgi,
                D3D_DRIVER_TYPE_UNKNOWN,
                HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT,
                Some(&[D3D_FEATURE_LEVEL_11_1, D3D_FEATURE_LEVEL_11_0]),
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )?;
        }
        let device: ID3D11Device = device.expect("dispositivo");
        let context: ID3D11DeviceContext = context.expect("contexto");
        unsafe {
            // Encoder, captura e conversão usam o dispositivo de threads diferentes.
            let _ = context.cast::<ID3D11Multithread>()?.SetMultithreadProtected(true);
            // Com um jogo ocupando a placa, a live (pouco trabalho por quadro) passa
            // na frente. Sem permissão para isso, segue na prioridade normal.
            if let Ok(dxgi) = device.cast::<IDXGIDevice>() {
                let _ = dxgi.SetGPUThreadPriority(7);
            }
        }
        Ok(Self { adapter, device, context: Mutex::new(context) })
    }

    pub fn context(&self) -> MutexGuard<'_, ID3D11DeviceContext> {
        self.context.lock().unwrap_or_else(|e| e.into_inner())
    }
}
