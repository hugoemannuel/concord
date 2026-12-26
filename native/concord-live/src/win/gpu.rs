//! A placa de vídeo usada pela live: um dispositivo D3D11 só para captura,
//! conversão e encoder, assim o quadro nunca sai da memória dela.

use std::sync::{Mutex, MutexGuard};

use windows::core::{Interface, Result};
use windows::Wdk::Graphics::Direct3D::{
    D3DKMTSetProcessSchedulingPriorityClass, D3DKMT_SCHEDULINGPRIORITYCLASS, D3DKMT_SCHEDULINGPRIORITYCLASS_NORMAL,
    D3DKMT_SCHEDULINGPRIORITYCLASS_REALTIME,
};
use windows::Win32::Foundation::{HMODULE, LUID};
use windows::Win32::Graphics::Direct3D::{D3D_DRIVER_TYPE_UNKNOWN, D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_11_1};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::*;
use windows::Win32::Graphics::Gdi::HMONITOR;
use windows::Win32::System::Threading::GetCurrentProcess;

pub const VENDOR_NVIDIA: u32 = 0x10de;
const VENDOR_INTEL: u32 = 0x8086;
/// "Microsoft Basic Render Driver": o desenho feito pelo processador.
const VENDOR_MICROSOFT: u32 = 0x1414;

#[derive(Clone)]
pub struct Adapter {
    pub dxgi: IDXGIAdapter1,
    pub luid: LUID,
    pub vendor: u32,
    /// O nome da placa ("NVIDIA GeForce RTX 4070").
    pub name: String,
}

impl Adapter {
    fn new(dxgi: IDXGIAdapter1) -> Result<Self> {
        let desc = unsafe { dxgi.GetDesc1()? };
        let name = String::from_utf16_lossy(&desc.Description).trim_end_matches('\0').trim().into();
        Ok(Self { dxgi, luid: desc.AdapterLuid, vendor: desc.VendorId, name })
    }

    /// Com um jogo usando a placa inteira, o Windows dá a vez a ele, e cada quadro da live
    /// esperava 35 ms na fila: 60 fps viravam 40. Com esta prioridade ela passa na frente,
    /// e é tão pouco trabalho que o jogo não sente. Só vale para o dispositivo criado
    /// depois; a "alta" não muda nada.
    pub fn go_first(&self) {
        let status = unsafe { D3DKMTSetProcessSchedulingPriorityClass(GetCurrentProcess(), class(self.vendor)) };
        if status.is_err() {
            note!("prioridade na placa: {status:?}");
        }
    }

    /// A saída de vídeo do monitor, se ele está ligado nesta placa.
    pub fn output(&self, monitor: HMONITOR) -> Option<IDXGIOutput> {
        (0..).map_while(|i| unsafe { self.dxgi.EnumOutputs(i).ok() }).find(|output| {
            unsafe { output.GetDesc() }.is_ok_and(|desc| desc.Monitor == monitor)
        })
    }
}

/// Nas placas da Intel fica a normal, como no OBS.
fn class(vendor: u32) -> D3DKMT_SCHEDULINGPRIORITYCLASS {
    if vendor == VENDOR_INTEL { D3DKMT_SCHEDULINGPRIORITYCLASS_NORMAL } else { D3DKMT_SCHEDULINGPRIORITYCLASS_REALTIME }
}

/// O desenho pelo processador, que todo Windows lista junto das placas.
#[cfg(test)]
pub fn basic() -> Option<Adapter> {
    let factory = unsafe { CreateDXGIFactory1::<IDXGIFactory1>() }.ok()?;
    let all = (0..).map_while(|i| unsafe { factory.EnumAdapters1(i).ok() });
    all.filter_map(|adapter| Adapter::new(adapter).ok()).find(|a| a.vendor == VENDOR_MICROSOFT)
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
        found.sort_by_key(|a| a.output(monitor).is_none());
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

fn create(adapter: &Adapter, flags: D3D11_CREATE_DEVICE_FLAG) -> Result<(ID3D11Device, ID3D11DeviceContext)> {
    let (mut device, mut context) = (None, None);
    unsafe {
        D3D11CreateDevice(
            &adapter.dxgi,
            D3D_DRIVER_TYPE_UNKNOWN,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT | flags,
            Some(&[D3D_FEATURE_LEVEL_11_1, D3D_FEATURE_LEVEL_11_0]),
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            Some(&mut context),
        )?;
    }
    Ok((device.expect("dispositivo"), context.expect("contexto")))
}

impl Gpu {
    pub fn new(adapter: Adapter) -> Result<Self> {
        // O desenho feito pelo processador recusa o pedido de vídeo; sem encoder, ele não faz falta.
        let (device, context) =
            create(&adapter, D3D11_CREATE_DEVICE_VIDEO_SUPPORT).or_else(|_| create(&adapter, Default::default()))?;
        unsafe {
            // Encoder, captura e conversão usam o dispositivo de threads diferentes.
            let _ = context.cast::<ID3D11Multithread>()?.SetMultithreadProtected(true);
            // Dentro da prioridade do processo (`go_first`), a maior.
            if let Ok(dxgi) = device.cast::<IDXGIDevice>() {
                let _ = dxgi.SetGPUThreadPriority(7);
            }
        }
        Ok(Self { adapter, device, context: Mutex::new(context) })
    }

    /// O driver reiniciou ou a placa sumiu: nada mais sai deste dispositivo.
    pub fn lost(&self) -> Option<windows::core::Error> {
        unsafe { self.device.GetDeviceRemovedReason() }.err()
    }

    pub fn context(&self) -> MutexGuard<'_, ID3D11DeviceContext> {
        self.context.lock().unwrap_or_else(|e| e.into_inner())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Wdk::Graphics::Direct3D::D3DKMTGetProcessSchedulingPriorityClass;

    /// Regressão: com a placa a 100% por um jogo, a live de 60 fps saía a 40.
    #[test]
    fn a_live_passa_na_frente_do_jogo_na_placa() {
        let Some(mut adapter) = adapters(None).into_iter().next() else { return };
        for (vendor, wanted) in [
            (VENDOR_NVIDIA, D3DKMT_SCHEDULINGPRIORITYCLASS_REALTIME),
            (VENDOR_INTEL, D3DKMT_SCHEDULINGPRIORITYCLASS_NORMAL),
        ] {
            adapter.vendor = vendor;
            adapter.go_first();
            let mut now = D3DKMT_SCHEDULINGPRIORITYCLASS::default();
            unsafe { D3DKMTGetProcessSchedulingPriorityClass(GetCurrentProcess(), &mut now) }.unwrap();
            assert_eq!(now, wanted);
        }
    }
}
