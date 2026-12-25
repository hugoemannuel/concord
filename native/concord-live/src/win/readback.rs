//! Traz um quadro da placa para a memória: só para o encoder do processador e
//! para a prévia (os da placa nunca passam por aqui).

use windows::core::Result;
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::{DXGI_FORMAT, DXGI_FORMAT_NV12};

use super::frame::Frame;
use super::gpu::Gpu;

/// Uma cópia que o processador pode ler.
pub struct Staging {
    texture: ID3D11Texture2D,
    pub size: (u32, u32),
    format: DXGI_FORMAT,
}
unsafe impl Send for Staging {}

impl Staging {
    pub fn like(gpu: &Gpu, source: &ID3D11Texture2D) -> Result<Self> {
        let mut desc = D3D11_TEXTURE2D_DESC::default();
        unsafe { source.GetDesc(&mut desc) };
        desc.Usage = D3D11_USAGE_STAGING;
        desc.BindFlags = 0;
        desc.MiscFlags = 0;
        desc.CPUAccessFlags = D3D11_CPU_ACCESS_READ.0 as u32;
        let mut texture = None;
        unsafe { gpu.device.CreateTexture2D(&desc, None, Some(&mut texture))? };
        Ok(Self { texture: texture.expect("textura"), size: (desc.Width, desc.Height), format: desc.Format })
    }

    /// Linhas de memória: o NV12 tem o croma, com metade da altura, embaixo do brilho.
    fn rows(&self) -> usize {
        let height = self.size.1 as usize;
        if self.format == DXGI_FORMAT_NV12 { height + height / 2 } else { height }
    }

    pub fn fits(&self, source: &ID3D11Texture2D) -> bool {
        let mut desc = D3D11_TEXTURE2D_DESC::default();
        unsafe { source.GetDesc(&mut desc) };
        (desc.Width, desc.Height, desc.Format) == (self.size.0, self.size.1, self.format)
    }

    pub fn copy(&self, gpu: &Gpu, source: &ID3D11Texture2D) {
        unsafe { gpu.context().CopyResource(&self.texture, source) };
    }

    /// Lê a cópia: `read(dados, bytes por linha)`. `wait = false` desiste (`None`)
    /// se a placa ainda não terminou de copiar.
    pub fn read<T>(&self, gpu: &Gpu, wait: bool, read: impl FnOnce(&[u8], usize) -> T) -> Result<Option<T>> {
        let flags = if wait { 0 } else { D3D11_MAP_FLAG_DO_NOT_WAIT.0 as u32 };
        let mut mapped = D3D11_MAPPED_SUBRESOURCE::default();
        let context = gpu.context();
        if let Err(error) = unsafe { context.Map(&self.texture, 0, D3D11_MAP_READ, flags, Some(&mut mapped)) } {
            let busy = error.code() == windows::Win32::Graphics::Dxgi::DXGI_ERROR_WAS_STILL_DRAWING;
            return if busy { Ok(None) } else { Err(error) };
        }
        // O DepthPitch do desenho pelo processador vem menor que o quadro.
        let size = mapped.RowPitch as usize * self.rows();
        let data = unsafe { std::slice::from_raw_parts(mapped.pData.cast::<u8>(), size) };
        let result = read(data, mapped.RowPitch as usize);
        unsafe { context.Unmap(&self.texture, 0) };
        Ok(Some(result))
    }
}

type Plane = (*mut u8, usize);

/// NV12 da placa → I420 nos ponteiros dados. Tamanho diferente do quadro
/// (camada menor no processador) sai pelo vizinho mais próximo na média 2x2.
/// `staging`: a cópia do quadro passado, reaproveitada.
pub fn i420(
    gpu: &Gpu,
    staging: &mut Option<Staging>,
    frame: &Frame,
    planes: [Plane; 3],
    size: (u32, u32),
) -> Result<()> {
    if staging.as_ref().is_none_or(|s| !s.fits(&frame.texture)) {
        *staging = Some(Staging::like(gpu, &frame.texture)?);
    }
    let staging = staging.as_ref().expect("acabou de criar");
    staging.copy(gpu, &frame.texture);
    let source = (frame.width as usize, frame.height as usize);
    let target = (size.0 as usize, size.1 as usize);
    staging.read(gpu, true, |data, pitch| unsafe {
        let chroma = &data[pitch * source.1..];
        scale(Samples { data, pitch, step: 1, offset: 0 }, source, planes[0], target);
        let (half, small) = ((source.0 / 2, source.1 / 2), (target.0.div_ceil(2), target.1.div_ceil(2)));
        scale(Samples { data: chroma, pitch, step: 2, offset: 0 }, half, planes[1], small);
        scale(Samples { data: chroma, pitch, step: 2, offset: 1 }, half, planes[2], small);
    })?;
    Ok(())
}

/// Um plano de um byte por amostra, talvez intercalado com outro.
#[derive(Clone, Copy)]
struct Samples<'a> {
    data: &'a [u8],
    pitch: usize,
    step: usize,
    offset: usize,
}

impl Samples<'_> {
    fn at(&self, x: usize, y: usize) -> u32 {
        u32::from(self.data[y * self.pitch + x * self.step + self.offset])
    }
}

/// # Safety
/// `target.0` precisa ter `size.1` linhas de `target.1` bytes.
unsafe fn scale(source: Samples, from: (usize, usize), target: Plane, size: (usize, usize)) {
    for y in 0..size.1 {
        let row = std::slice::from_raw_parts_mut(target.0.add(y * target.1), size.0);
        if from == size && source.step == 1 {
            row.copy_from_slice(&source.data[y * source.pitch..][..size.0]);
            continue;
        }
        let (top, bottom) = span(y, size.1, from.1);
        for (x, out) in row.iter_mut().enumerate() {
            let (left, right) = span(x, size.0, from.0);
            let sum = source.at(left, top) + source.at(right, top) + source.at(left, bottom) + source.at(right, bottom);
            *out = ((sum + 2) / 4) as u8;
        }
    }
}

/// As duas amostras de origem que cobrem a posição `i` de um eixo reduzido.
fn span(i: usize, size: usize, from: usize) -> (usize, usize) {
    let first = (i * from / size).min(from - 1);
    let last = (((i + 1) * from).div_ceil(size)).saturating_sub(1);
    (first, last.clamp(first, from - 1))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mesmo_tamanho_copia_cada_amostra() {
        let data = [1, 9, 2, 9, 3, 9, 0, 0, 4, 9, 5, 9, 6, 9, 0, 0];
        let mut out = [0u8; 6];
        let source = Samples { data: &data, pitch: 8, step: 2, offset: 0 };
        unsafe { scale(source, (3, 2), (out.as_mut_ptr(), 3), (3, 2)) };
        assert_eq!(out, [1, 2, 3, 4, 5, 6]);
    }

    #[test]
    fn metade_do_tamanho_faz_a_media() {
        let data = [10, 20, 30, 40, 10, 20, 30, 40];
        let mut out = [0u8; 2];
        let source = Samples { data: &data, pitch: 4, step: 1, offset: 0 };
        unsafe { scale(source, (4, 2), (out.as_mut_ptr(), 2), (2, 1)) };
        assert_eq!(out, [15, 35]);
    }
}
