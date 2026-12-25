//! Converte e reduz os quadros na placa (convert.hlsl).

use std::ffi::c_void;

use windows::core::{s, Result, PCSTR};
use windows::Win32::Graphics::Direct3D::Fxc::{D3DCompile, D3DCOMPILE_OPTIMIZATION_LEVEL3};
use windows::Win32::Graphics::Direct3D::{ID3DBlob, D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;

use super::frame::Frame;
use super::gpu::Gpu;

#[repr(C)]
#[derive(Clone, Copy)]
struct Params {
    source: [f32; 2],
    target: [f32; 2],
    axis: [f32; 2],
    white: f32,
    reserved: f32,
}

/// O que ler da captura: o tamanho útil (a textura pode ser maior) e, num
/// monitor HDR, quanto vale o branco do SDR em scRGB.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Input {
    pub width: u32,
    pub height: u32,
    pub hdr_white: Option<f32>,
}

/// Uma textura RGB de trabalho (passos da redução e a prévia).
struct Scratch {
    texture: ID3D11Texture2D,
    target: ID3D11RenderTargetView,
    view: ID3D11ShaderResourceView,
    size: (u32, u32),
}

impl Scratch {
    fn new(device: &ID3D11Device, size: (u32, u32)) -> Result<Self> {
        let desc = D3D11_TEXTURE2D_DESC {
            Width: size.0,
            Height: size.1,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: (D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0) as u32,
            ..Default::default()
        };
        let (mut texture, mut target, mut view) = (None, None, None);
        unsafe {
            device.CreateTexture2D(&desc, None, Some(&mut texture))?;
            let texture: ID3D11Texture2D = texture.expect("textura");
            device.CreateRenderTargetView(&texture, None, Some(&mut target))?;
            device.CreateShaderResourceView(&texture, None, Some(&mut view))?;
            Ok(Self { texture, target: target.expect("rtv"), view: view.expect("srv"), size })
        }
    }
}

/// Reaproveita a textura enquanto o tamanho não muda.
fn scratch<'a>(slot: &'a mut Option<Scratch>, device: &ID3D11Device, size: (u32, u32)) -> Result<&'a Scratch> {
    if slot.as_ref().is_none_or(|s| s.size != size) {
        *slot = Some(Scratch::new(device, size)?);
    }
    Ok(slot.as_ref().expect("acabou de criar"))
}

pub struct Converter {
    vertex: ID3D11VertexShader,
    reduce: ID3D11PixelShader,
    luma: ID3D11PixelShader,
    chroma: ID3D11PixelShader,
    nv12_luma: ID3D11PixelShader,
    nv12_chroma: ID3D11PixelShader,
    preview: ID3D11PixelShader,
    params: ID3D11Buffer,
    sampler: ID3D11SamplerState,
    horizontal: Option<Scratch>,
    scaled: Option<Scratch>,
    small: Option<Scratch>,
}
unsafe impl Send for Converter {}

fn compile(entry: PCSTR, profile: PCSTR) -> Result<ID3DBlob> {
    const SOURCE: &str = include_str!("convert.hlsl");
    let (mut code, mut errors) = (None, None);
    let result = unsafe {
        D3DCompile(
            SOURCE.as_ptr().cast(),
            SOURCE.len(),
            s!("convert.hlsl"),
            None,
            None,
            entry,
            profile,
            D3DCOMPILE_OPTIMIZATION_LEVEL3,
            0,
            &mut code,
            Some(&mut errors),
        )
    };
    if let (Err(_), Some(errors)) = (&result, &errors) {
        eprintln!("shader: {}", String::from_utf8_lossy(bytes(errors)));
    }
    result.map(|()| code.expect("shader"))
}

fn bytes(blob: &ID3DBlob) -> &[u8] {
    unsafe { std::slice::from_raw_parts(blob.GetBufferPointer().cast::<u8>(), blob.GetBufferSize()) }
}

/// Um passo: de quais texturas, para onde, com que shader.
struct Pass<'a> {
    shader: &'a ID3D11PixelShader,
    inputs: [Option<ID3D11ShaderResourceView>; 2],
    output: &'a ID3D11RenderTargetView,
    size: (u32, u32),
    params: Params,
}

impl Converter {
    pub fn new(gpu: &Gpu) -> Result<Self> {
        let device = &gpu.device;
        let pixel = |entry| -> Result<ID3D11PixelShader> {
            let code = compile(entry, s!("ps_5_0"))?;
            let mut shader = None;
            unsafe { device.CreatePixelShader(bytes(&code), None, Some(&mut shader))? };
            Ok(shader.expect("pixel shader"))
        };
        let code = compile(s!("vs"), s!("vs_5_0"))?;
        let (mut vertex, mut params, mut sampler) = (None, None, None);
        unsafe {
            device.CreateVertexShader(bytes(&code), None, Some(&mut vertex))?;
            let desc = D3D11_BUFFER_DESC {
                ByteWidth: size_of::<Params>() as u32,
                Usage: D3D11_USAGE_DEFAULT,
                BindFlags: D3D11_BIND_CONSTANT_BUFFER.0 as u32,
                ..Default::default()
            };
            device.CreateBuffer(&desc, None, Some(&mut params))?;
            let desc = D3D11_SAMPLER_DESC {
                Filter: D3D11_FILTER_MIN_MAG_MIP_LINEAR,
                AddressU: D3D11_TEXTURE_ADDRESS_CLAMP,
                AddressV: D3D11_TEXTURE_ADDRESS_CLAMP,
                AddressW: D3D11_TEXTURE_ADDRESS_CLAMP,
                MaxLOD: f32::MAX,
                ..Default::default()
            };
            device.CreateSamplerState(&desc, Some(&mut sampler))?;
        }
        Ok(Self {
            vertex: vertex.expect("vertex shader"),
            reduce: pixel(s!("reduzir"))?,
            luma: pixel(s!("ps_luma"))?,
            chroma: pixel(s!("ps_croma"))?,
            nv12_luma: pixel(s!("ps_nv12_luma"))?,
            nv12_chroma: pixel(s!("ps_nv12_croma"))?,
            preview: pixel(s!("ps_previa"))?,
            params: params.expect("constantes"),
            sampler: sampler.expect("sampler"),
            horizontal: None,
            scaled: None,
            small: None,
        })
    }

    fn draw(&self, context: &ID3D11DeviceContext, pass: &Pass) {
        let viewport = D3D11_VIEWPORT {
            Width: pass.size.0 as f32,
            Height: pass.size.1 as f32,
            MaxDepth: 1.0,
            ..Default::default()
        };
        let params: *const c_void = (&raw const pass.params).cast();
        unsafe {
            context.UpdateSubresource(&self.params, 0, None, params, 0, 0);
            context.OMSetRenderTargets(Some(&[Some(pass.output.clone())]), None);
            context.RSSetViewports(Some(&[viewport]));
            context.IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
            context.VSSetShader(&self.vertex, None);
            context.PSSetShader(pass.shader, None);
            context.PSSetConstantBuffers(0, Some(&[Some(self.params.clone())]));
            context.PSSetSamplers(0, Some(&[Some(self.sampler.clone())]));
            context.PSSetShaderResources(0, Some(&pass.inputs));
            context.Draw(3, 0);
            // Solta tudo: a saída de um passo é a entrada do próximo.
            context.PSSetShaderResources(0, Some(&[None, None]));
            context.OMSetRenderTargets(None, None);
        }
    }

    /// Captura (RGB) → NV12 no tamanho de `output`.
    pub fn draw_nv12(&mut self, gpu: &Gpu, source: &ID3D11ShaderResourceView, input: Input, output: &Frame) -> Result<()> {
        let size = (output.width, output.height);
        let mut view = source.clone();
        let mut from = (input.width, input.height);
        let mut white = input.hdr_white.unwrap_or(0.0);
        let context = gpu.context();
        if from != size {
            for vertical in [false, true] {
                let next = if vertical { size } else { (size.0, from.1) };
                let slot = if vertical { &mut self.scaled } else { &mut self.horizontal };
                let target = scratch(slot, &gpu.device, next)?;
                let (output, next_view) = (target.target.clone(), target.view.clone());
                let axis = if vertical { [0.0, 1.0] } else { [1.0, 0.0] };
                self.draw(&context, &Pass {
                    shader: &self.reduce,
                    inputs: [Some(view), None],
                    output: &output,
                    size: next,
                    params: params(from, next, axis, white),
                });
                (view, from, white) = (next_view, next, 0.0);
            }
        }
        let half = (size.0 / 2, size.1 / 2);
        for (shader, output, area) in [(&self.luma, &output.luma, size), (&self.chroma, &output.chroma, half)] {
            let params = params(from, area, [0.0, 0.0], white);
            self.draw(&context, &Pass { shader, inputs: [Some(view.clone()), None], output, size: area, params });
        }
        Ok(())
    }

    /// NV12 → NV12 menor (camada de baixo).
    pub fn shrink(&self, gpu: &Gpu, source: &Frame, output: &Frame) {
        let size = (output.width, output.height);
        let half = (size.0 / 2, size.1 / 2);
        let inputs = [Some(source.luma_view.clone()), Some(source.chroma_view.clone())];
        let context = gpu.context();
        for (shader, output, area) in [(&self.nv12_luma, &output.luma, size), (&self.nv12_chroma, &output.chroma, half)] {
            let params = params((source.width, source.height), area, [0.0, 0.0], 0.0);
            self.draw(&context, &Pass { shader, inputs: inputs.clone(), output, size: area, params });
        }
    }

    /// Captura → RGB pequeno, para a prévia.
    pub fn draw_preview(&mut self, gpu: &Gpu, source: &ID3D11ShaderResourceView, input: Input, size: (u32, u32)) -> Result<ID3D11Texture2D> {
        let small = scratch(&mut self.small, &gpu.device, size)?;
        let (texture, output) = (small.texture.clone(), small.target.clone());
        let params = params((input.width, input.height), size, [0.0, 0.0], input.hdr_white.unwrap_or(0.0));
        let context = gpu.context();
        self.draw(&context, &Pass { shader: &self.preview, inputs: [Some(source.clone()), None], output: &output, size, params });
        Ok(texture)
    }
}

fn params(source: (u32, u32), target: (u32, u32), axis: [f32; 2], white: f32) -> Params {
    Params {
        source: [source.0 as f32, source.1 as f32],
        target: [target.0 as f32, target.1 as f32],
        axis,
        white,
        reserved: 0.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::win::frame::Frame;
    use crate::win::gpu::{adapters, Gpu};
    use crate::win::readback::i420;

    /// Uma imagem de uma cor só (BGRA) → o Y, U e V do meio dela.
    fn converted(color: [u8; 4], source: (u32, u32), target: (u32, u32)) -> Option<[u8; 3]> {
        let gpu = Gpu::new(adapters(None).into_iter().next()?).ok()?;
        let pixels: Vec<u8> = color.repeat((source.0 * source.1) as usize);
        let desc = D3D11_TEXTURE2D_DESC {
            Width: source.0,
            Height: source.1,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: D3D11_BIND_SHADER_RESOURCE.0 as u32,
            ..Default::default()
        };
        let data = D3D11_SUBRESOURCE_DATA {
            pSysMem: pixels.as_ptr().cast(),
            SysMemPitch: source.0 * 4,
            ..Default::default()
        };
        let (mut texture, mut view) = (None, None);
        unsafe {
            gpu.device.CreateTexture2D(&desc, Some(&data), Some(&mut texture)).unwrap();
            gpu.device.CreateShaderResourceView(texture.as_ref().unwrap(), None, Some(&mut view)).unwrap();
        }
        let output = Frame::new(&gpu.device, target.0, target.1).unwrap();
        let input = Input { width: source.0, height: source.1, hdr_white: None };
        Converter::new(&gpu).unwrap().draw_nv12(&gpu, &view.unwrap(), input, &output).unwrap();

        let (width, height) = (target.0 as usize, target.1 as usize);
        let half = width / 2;
        let mut planes = [vec![0u8; width * height], vec![0; half * height / 2], vec![0; half * height / 2]];
        let [y, u, v] = &mut planes;
        let pointers = [(y.as_mut_ptr(), width), (u.as_mut_ptr(), half), (v.as_mut_ptr(), half)];
        i420(&gpu, &output, pointers, target).unwrap();
        Some([planes[0][width * height / 2 + half], planes[1][half * height / 4 + 1], planes[2][half * height / 4 + 1]])
    }

    fn close(found: Option<[u8; 3]>, wanted: [u8; 3]) {
        // Sem placa nem WARP (contêiner): nada a conferir.
        let Some(found) = found else { return };
        assert!(found.iter().zip(wanted).all(|(&a, b)| a.abs_diff(b) <= 1), "{found:?} != {wanted:?}");
    }

    /// Valores da tabela BT.709 de faixa limitada: errar a matriz ou a faixa
    /// deixa a live lavada ou escura para quem assiste.
    #[test]
    fn cores_em_bt709_de_faixa_limitada() {
        close(converted([255, 255, 255, 255], (64, 64), (64, 64)), [235, 128, 128]);
        close(converted([0, 0, 0, 255], (64, 64), (64, 64)), [16, 128, 128]);
        close(converted([0, 0, 255, 255], (64, 64), (64, 64)), [63, 102, 240]);
        close(converted([255, 0, 0, 255], (64, 64), (64, 64)), [32, 240, 118]);
    }

    #[test]
    fn reduzir_nao_muda_a_cor() {
        close(converted([0, 255, 0, 255], (128, 96), (52, 38)), [173, 42, 26]);
    }
}
