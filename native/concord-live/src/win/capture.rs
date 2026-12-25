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
use windows::Win32::Graphics::Dxgi::Common::DXGI_FORMAT_R16G16B16A16_FLOAT;
use windows::Win32::Graphics::Dxgi::IDXGIDevice;
use windows::Win32::System::WinRT::Direct3D11::{CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess};
use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;

use super::gpu::Gpu;
use super::target::Target;

/// Texturas que o sistema reveza: uma fica conosco (o quadro mais novo) e, com só
/// duas livres, uma pausa curta nossa já perderia quadro.
const BUFFERS: i32 = 4;

/// O menor intervalo entre quadros, em 100 ns. Com o G-Sync seguindo a janela em primeiro
/// plano, qualquer valor maior (1 ms já basta) faz o Windows pular um quadro sim, outro não:
/// um jogo a 60 fps chegava a 38. O 1 ms vai antes para a versão que recusar o menor.
const SHORTEST_INTERVALS: [i64; 2] = [10_000, 1];

/// O aviso do sistema (threads dele) para a thread da captura: há quadro novo.
#[derive(Default)]
struct Signal {
    arrived: Mutex<bool>,
    changed: Condvar,
}

pub struct Captured {
    pub view: ID3D11ShaderResourceView,
    /// O tamanho útil (a textura pode ser maior, logo depois de redimensionar).
    pub size: (u32, u32),
    /// Quando apareceu na tela (relógio do sistema).
    pub at: Duration,
    /// Em ponto flutuante (monitor em HDR).
    pub hdr: bool,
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

fn format(hdr: bool) -> DirectXPixelFormat {
    if hdr { DirectXPixelFormat::R16G16B16A16Float } else { DirectXPixelFormat::B8G8R8A8UIntNormalized }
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
        for ticks in SHORTEST_INTERVALS {
            let _ = session.SetMinUpdateInterval(TimeSpan { Duration: ticks });
        }
    }
    // Menus e dicas da janela transmitida aparecem na live.
    if has_property(h!("IncludeSecondaryWindows")) {
        let _ = session.SetIncludeSecondaryWindows(true);
    }
}

impl Capture {
    pub fn start(gpu: &Gpu, target: Target, border: bool, hdr: bool) -> Result<Self> {
        let item = item(target)?;
        let size = match target.restored_size() {
            Some((width, height)) => SizeInt32 { Width: width, Height: height },
            None => item.Size()?,
        };
        let device: IDirect3DDevice =
            unsafe { CreateDirect3D11DeviceFromDXGIDevice(&gpu.device.cast::<IDXGIDevice>()?)?.cast()? };
        let format = format(hdr);
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(&device, format, BUFFERS, size)?;
        let signal = Arc::new(Signal::default());
        let on_frame = signal.clone();
        pool.FrameArrived(&TypedEventHandler::new(move |_, _| {
            *on_frame.arrived.lock().unwrap_or_else(|e| e.into_inner()) = true;
            on_frame.changed.notify_one();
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

    /// Espera um quadro novo; `false` = nenhum neste tempo.
    pub fn wait(&self, timeout: Duration) -> bool {
        let arrived = self.signal.arrived.lock().unwrap_or_else(|e| e.into_inner());
        let (mut arrived, _) = self
            .signal
            .changed
            .wait_timeout_while(arrived, timeout, |arrived| !*arrived)
            .unwrap_or_else(|e| e.into_inner());
        std::mem::take(&mut *arrived)
    }

    /// O monitor entrou em HDR ou saiu dele (ou a janela mudou de monitor): os
    /// próximos quadros vêm nas cores dele.
    pub fn set_hdr(&mut self, hdr: bool) -> Result<()> {
        if self.format == format(hdr) {
            return Ok(());
        }
        self.format = format(hdr);
        self.pool.Recreate(&self.device, self.format, BUFFERS, self.size)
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
        let hdr = desc.Format == DXGI_FORMAT_R16G16B16A16_FLOAT;
        Ok(Some(Captured { view: view.expect("srv"), size, at, hdr, _frame: frame }))
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        let _ = self.session.Close();
        let _ = self.pool.Close();
    }
}
