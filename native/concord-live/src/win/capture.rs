//! Captura de tela pelo Windows.Graphics.Capture, em textura da placa: o
//! sistema entrega cada atualização da janela ou do monitor, sem cópia pela
//! memória e sem limite de 60 por segundo.

use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

use windows::core::{factory, h, Interface, Result, HSTRING};
use windows::Foundation::Metadata::ApiInformation;
use windows::Foundation::{TimeSpan, TypedEventHandler};
use windows::Graphics::Capture::*;
use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
use windows::Graphics::DirectX::DirectXPixelFormat;
use windows::Graphics::SizeInt32;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::IDXGIDevice;
use windows::Win32::System::WinRT::Direct3D11::{CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess};
use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;

use super::gpu::Gpu;
use super::target::Target;

/// Texturas que o sistema reveza. Com 2, uma pausa curta nossa já perde quadro.
const BUFFERS: i32 = 3;

#[derive(Default)]
struct State {
    arrived: bool,
    closed: bool,
}

/// O aviso do sistema (threads dele) para a thread da captura.
#[derive(Default)]
struct Signal {
    state: Mutex<State>,
    changed: Condvar,
}

impl Signal {
    fn set(&self, change: impl FnOnce(&mut State)) {
        change(&mut self.state.lock().unwrap_or_else(|e| e.into_inner()));
        self.changed.notify_one();
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Wait {
    Frame,
    Timeout,
    /// A janela fechou ou o monitor sumiu.
    Closed,
}

pub struct Captured {
    pub view: ID3D11ShaderResourceView,
    /// O tamanho útil (a textura pode ser maior, logo depois de redimensionar).
    pub size: (u32, u32),
    /// Quando apareceu na tela (relógio do sistema).
    pub at: Duration,
    // Volta para o sistema ao soltar: só depois de desenhar a partir dela.
    _frame: Direct3D11CaptureFrame,
}

pub struct Capture {
    device: IDirect3DDevice,
    pool: Direct3D11CaptureFramePool,
    session: GraphicsCaptureSession,
    format: DirectXPixelFormat,
    size: SizeInt32,
    signal: Arc<Signal>,
}
unsafe impl Send for Capture {}

/// O Windows daqui captura telas por programa (10 1903 em diante)?
pub fn supported() -> bool {
    GraphicsCaptureSession::IsSupported().unwrap_or(false) && has_property(h!("IsCursorCaptureEnabled"))
}

fn has_property(name: &HSTRING) -> bool {
    ApiInformation::IsPropertyPresent(h!("Windows.Graphics.Capture.GraphicsCaptureSession"), name).unwrap_or(false)
}

fn item(target: Target) -> Result<GraphicsCaptureItem> {
    let interop = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?;
    unsafe {
        match target {
            Target::Window(window) => interop.CreateForWindow(window),
            Target::Monitor(monitor) => interop.CreateForMonitor(monitor),
        }
    }
}

/// Os ajustes que dependem da versão do Windows: sem suporte, fica o padrão.
fn configure(session: &GraphicsCaptureSession, border: bool) {
    let _ = session.SetIsCursorCaptureEnabled(true);
    if !border && has_property(h!("IsBorderRequired")) {
        let _ = GraphicsCaptureAccess::RequestAccessAsync(GraphicsCaptureAccessKind::Borderless)
            .and_then(|access| access.join());
        let _ = session.SetIsBorderRequired(false);
    }
    // O padrão do Windows 11 é no máximo 60 por segundo, contados em quadros
    // inteiros do monitor: a 165 Hz dá 55. Quem escolhe os quadros é o Pacer.
    if has_property(h!("MinUpdateInterval")) {
        let _ = session.SetMinUpdateInterval(TimeSpan { Duration: 10_000 });
    }
    // Menus e dicas da janela transmitida aparecem na live.
    if has_property(h!("IncludeSecondaryWindows")) {
        let _ = session.SetIncludeSecondaryWindows(true);
    }
}

impl Capture {
    pub fn start(gpu: &Gpu, target: Target, border: bool, hdr: bool) -> Result<Self> {
        let item = item(target)?;
        let size = item.Size()?;
        let device: IDirect3DDevice =
            unsafe { CreateDirect3D11DeviceFromDXGIDevice(&gpu.device.cast::<IDXGIDevice>()?)?.cast()? };
        let format =
            if hdr { DirectXPixelFormat::R16G16B16A16Float } else { DirectXPixelFormat::B8G8R8A8UIntNormalized };
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(&device, format, BUFFERS, size)?;
        let signal = Arc::new(Signal::default());
        let on_frame = signal.clone();
        pool.FrameArrived(&TypedEventHandler::new(move |_, _| {
            on_frame.set(|state| state.arrived = true);
            Ok(())
        }))?;
        let on_close = signal.clone();
        item.Closed(&TypedEventHandler::new(move |_, _| {
            on_close.set(|state| state.closed = true);
            Ok(())
        }))?;
        let session = pool.CreateCaptureSession(&item)?;
        configure(&session, border);
        session.StartCapture()?;
        Ok(Self { device, pool, session, format, size, signal })
    }

    pub fn size(&self) -> (u32, u32) {
        (self.size.Width.max(1) as u32, self.size.Height.max(1) as u32)
    }

    pub fn wait(&self, timeout: Duration) -> Wait {
        let state = self.signal.state.lock().unwrap_or_else(|e| e.into_inner());
        let (mut state, _) = self
            .signal
            .changed
            .wait_timeout_while(state, timeout, |state| !state.arrived && !state.closed)
            .unwrap_or_else(|e| e.into_inner());
        if state.closed {
            Wait::Closed
        } else if std::mem::take(&mut state.arrived) {
            Wait::Frame
        } else {
            Wait::Timeout
        }
    }

    /// O próximo quadro da fila, na ordem; `None` = acabaram.
    pub fn next(&mut self, gpu: &Gpu) -> Result<Option<Captured>> {
        // Fila vazia vem como erro sem código (ponteiro nulo).
        let Ok(frame) = self.pool.TryGetNextFrame() else { return Ok(None) };
        let content = frame.ContentSize()?;
        let texture: ID3D11Texture2D =
            unsafe { frame.Surface()?.cast::<IDirect3DDxgiInterfaceAccess>()?.GetInterface()? };
        let mut desc = D3D11_TEXTURE2D_DESC::default();
        let mut view = None;
        unsafe {
            texture.GetDesc(&mut desc);
            gpu.device.CreateShaderResourceView(&texture, None, Some(&mut view))?;
        }
        let at = Duration::from_nanos(frame.SystemRelativeTime()?.Duration.max(0) as u64 * 100);
        let size = (
            (content.Width.max(1) as u32).min(desc.Width),
            (content.Height.max(1) as u32).min(desc.Height),
        );
        if content != self.size && content.Width > 0 && content.Height > 0 {
            // A janela mudou de tamanho: os próximos já vêm inteiros.
            self.size = content;
            self.pool.Recreate(&self.device, self.format, BUFFERS, content)?;
        }
        Ok(Some(Captured { view: view.expect("srv"), size, at, _frame: frame }))
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        let _ = self.session.Close();
        let _ = self.pool.Close();
    }
}
