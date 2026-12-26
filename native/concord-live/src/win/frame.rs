//! Os quadros da live: texturas NV12 na placa, reaproveitadas, e a tabela que
//! dá um número (slot) a cada quadro entregue ao WebRTC.

use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};

use windows::core::Result;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;

use super::gpu::Gpu;

/// Quadros em uso ao mesmo tempo (captura, fila do WebRTC, camadas no encoder).
/// Passou disso, alguém travou: o quadro novo é descartado.
const MAX_FRAMES: usize = 12;

/// O pedaço de um quadro que uma camada usa, em pixels (SalinhaCrop em
/// external_video_encoder.h).
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Crop {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

pub struct Frame {
    pub texture: ID3D11Texture2D,
    pub luma: ID3D11RenderTargetView,
    pub chroma: ID3D11RenderTargetView,
    pub luma_view: ID3D11ShaderResourceView,
    pub chroma_view: ID3D11ShaderResourceView,
    pub width: u32,
    pub height: u32,
}
unsafe impl Send for Frame {}
unsafe impl Sync for Frame {}

impl Frame {
    pub fn whole(&self) -> Crop {
        Crop { x: 0, y: 0, width: self.width as i32, height: self.height as i32 }
    }

    pub fn new(device: &ID3D11Device, width: u32, height: u32) -> Result<Self> {
        let desc = D3D11_TEXTURE2D_DESC {
            Width: width,
            Height: height,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_NV12,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: (D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0) as u32,
            ..Default::default()
        };
        unsafe {
            let mut texture = None;
            device.CreateTexture2D(&desc, None, Some(&mut texture))?;
            let texture: ID3D11Texture2D = texture.expect("textura");
            let target = |format| {
                let desc = D3D11_RENDER_TARGET_VIEW_DESC {
                    Format: format,
                    ViewDimension: D3D11_RTV_DIMENSION_TEXTURE2D,
                    ..Default::default()
                };
                let mut view = None;
                device.CreateRenderTargetView(&texture, Some(&desc), Some(&mut view)).map(|()| view.expect("rtv"))
            };
            let source = |format| {
                let mut desc = D3D11_SHADER_RESOURCE_VIEW_DESC {
                    Format: format,
                    ViewDimension: windows::Win32::Graphics::Direct3D::D3D11_SRV_DIMENSION_TEXTURE2D,
                    ..Default::default()
                };
                desc.Anonymous.Texture2D = D3D11_TEX2D_SRV { MostDetailedMip: 0, MipLevels: 1 };
                let mut view = None;
                device.CreateShaderResourceView(&texture, Some(&desc), Some(&mut view)).map(|()| view.expect("srv"))
            };
            Ok(Self {
                luma: target(DXGI_FORMAT_R8_UNORM)?,
                chroma: target(DXGI_FORMAT_R8G8_UNORM)?,
                luma_view: source(DXGI_FORMAT_R8_UNORM)?,
                chroma_view: source(DXGI_FORMAT_R8G8_UNORM)?,
                texture,
                width,
                height,
            })
        }
    }
}

/// Texturas de um tamanho só; mudou o tamanho, começa outra leva.
#[derive(Default)]
pub struct FramePool {
    frames: Vec<Arc<Frame>>,
}

impl FramePool {
    /// Uma textura que ninguém está usando; `None` = todas ocupadas.
    pub fn take(&mut self, gpu: &Gpu, width: u32, height: u32) -> Result<Option<Arc<Frame>>> {
        // As de outro tamanho morrem quando o último encoder as soltar.
        self.frames.retain(|f| (f.width, f.height) == (width, height));
        if let Some(free) = self.frames.iter().find(|f| Arc::strong_count(f) == 1) {
            return Ok(Some(free.clone()));
        }
        if self.frames.len() >= MAX_FRAMES {
            return Ok(None);
        }
        let frame = Arc::new(Frame::new(&gpu.device, width, height)?);
        self.frames.push(frame.clone());
        Ok(Some(frame))
    }
}

#[derive(Default)]
struct Slots {
    frames: HashMap<i32, Arc<Frame>>,
    next: i32,
}

fn slots() -> MutexGuard<'static, Slots> {
    static SLOTS: OnceLock<Mutex<Slots>> = OnceLock::new();
    SLOTS.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner())
}

/// Dá um número ao quadro; quem recebe solta com `release_slot`.
pub fn new_slot(frame: Arc<Frame>) -> i32 {
    let mut slots = slots();
    loop {
        slots.next = slots.next.checked_add(1).unwrap_or(1);
        let id = slots.next;
        if let std::collections::hash_map::Entry::Vacant(entry) = slots.frames.entry(id) {
            entry.insert(frame);
            return id;
        }
    }
}

pub fn slot(id: i32) -> Option<Arc<Frame>> {
    slots().frames.get(&id).cloned()
}

pub fn release_slot(id: i32) {
    // O Arc cai fora da trava: soltar uma textura pode demorar.
    let frame = slots().frames.remove(&id);
    drop(frame);
}
