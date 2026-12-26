//! O desenho da cena (cena.hlsl) em D3D11, para a janela e para a referência.

use std::io::Write;

use windows::core::{s, Interface, Result, PCSTR};
use windows::Win32::Foundation::HMODULE;
use windows::Win32::Graphics::Direct3D::Fxc::D3DCompile;
use windows::Win32::Graphics::Direct3D::{
    ID3DBlob, D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST, D3D_DRIVER_TYPE_HARDWARE,
};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC};

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Quadro {
    pub contador: u32,
    pub relogio: u32,
    pub modo: u32,
    pub carga: u32,
    pub tamanho: [f32; 2],
    pub folga: [f32; 2],
}

pub fn modo(nome: &str) -> std::result::Result<u32, String> {
    match nome {
        "jogo" => Ok(0),
        "texto" => Ok(1),
        "parado" => Ok(2),
        outro => Err(format!("modo desconhecido: {outro}")),
    }
}

fn compilar(entrada: PCSTR, alvo: PCSTR) -> Result<ID3DBlob> {
    let fonte = include_str!("cena.hlsl");
    let (mut blob, mut erros) = (None, None);
    let resultado = unsafe {
        D3DCompile(fonte.as_ptr().cast(), fonte.len(), None, None, None, entrada, alvo, 0, 0, &mut blob, Some(&mut erros))
    };
    if let Some(erros) = erros {
        let bytes = unsafe { std::slice::from_raw_parts(erros.GetBufferPointer().cast::<u8>(), erros.GetBufferSize()) };
        eprintln!("{}", String::from_utf8_lossy(bytes));
    }
    resultado?;
    Ok(blob.expect("D3DCompile devolve o blob"))
}

fn bytes(blob: &ID3DBlob) -> &[u8] {
    unsafe { std::slice::from_raw_parts(blob.GetBufferPointer().cast(), blob.GetBufferSize()) }
}

/// Com carga, a tela sai em ladrilhos (colunas, linhas): um jogo faz centenas de desenhos
/// curtos, e a placa troca de programa entre eles. Um desenho só, de 14 ms, não a soltava.
const LADRILHOS: (u32, u32) = (20, 12);

fn ladrilhos(tamanho: [f32; 2], carga: u32) -> Vec<D3D11_VIEWPORT> {
    let (colunas, linhas) = if carga > 0 { LADRILHOS } else { (1, 1) };
    let borda = |total: f32, i: u32, n: u32| (total * i as f32 / n as f32).round();
    (0..colunas * linhas)
        .map(|i| {
            let (x, y) = (i % colunas, i / colunas);
            let (esquerda, topo) = (borda(tamanho[0], x, colunas), borda(tamanho[1], y, linhas));
            D3D11_VIEWPORT {
                TopLeftX: esquerda,
                TopLeftY: topo,
                Width: borda(tamanho[0], x + 1, colunas) - esquerda,
                Height: borda(tamanho[1], y + 1, linhas) - topo,
                MaxDepth: 1.0,
                ..Default::default()
            }
        })
        .collect()
}

pub struct Cena {
    pub device: ID3D11Device,
    pub context: ID3D11DeviceContext,
    vs: ID3D11VertexShader,
    ps: ID3D11PixelShader,
    constantes: ID3D11Buffer,
}

impl Cena {
    pub fn nova() -> Result<Self> {
        let (mut device, mut context) = (None, None);
        unsafe {
            D3D11CreateDevice(
                None,
                D3D_DRIVER_TYPE_HARDWARE,
                HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                None,
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )?;
        }
        let device: ID3D11Device = device.expect("device");
        let (codigo_vs, codigo_ps) = (compilar(s!("vs"), s!("vs_5_0"))?, compilar(s!("ps"), s!("ps_5_0"))?);
        let (mut vs, mut ps, mut constantes) = (None, None, None);
        let desc = D3D11_BUFFER_DESC {
            ByteWidth: size_of::<Quadro>() as u32,
            Usage: D3D11_USAGE_DEFAULT,
            BindFlags: D3D11_BIND_CONSTANT_BUFFER.0 as u32,
            ..Default::default()
        };
        unsafe {
            device.CreateVertexShader(bytes(&codigo_vs), None, Some(&mut vs))?;
            device.CreatePixelShader(bytes(&codigo_ps), None, Some(&mut ps))?;
            device.CreateBuffer(&desc, None, Some(&mut constantes))?;
        }
        Ok(Self {
            device,
            context: context.expect("context"),
            vs: vs.expect("vs"),
            ps: ps.expect("ps"),
            constantes: constantes.expect("constantes"),
        })
    }

    pub fn desenhar(&self, alvo: &ID3D11RenderTargetView, quadro: &Quadro) {
        unsafe {
            let c = &self.context;
            c.UpdateSubresource(&self.constantes, 0, None, (quadro as *const Quadro).cast(), 0, 0);
            c.OMSetRenderTargets(Some(&[Some(alvo.clone())]), None);
            c.IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
            c.VSSetShader(&self.vs, None);
            c.PSSetShader(&self.ps, None);
            c.PSSetConstantBuffers(0, Some(&[Some(self.constantes.clone())]));
            for area in ladrilhos(quadro.tamanho, quadro.carga) {
                c.RSSetViewports(Some(&[area]));
                c.Draw(3, 0);
            }
        }
    }

    fn textura(&self, largura: u32, altura: u32, uso: D3D11_USAGE, bind: u32, cpu: u32) -> Result<ID3D11Texture2D> {
        let desc = D3D11_TEXTURE2D_DESC {
            Width: largura,
            Height: altura,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: uso,
            BindFlags: bind,
            CPUAccessFlags: cpu,
            MiscFlags: 0,
        };
        let mut textura = None;
        unsafe { self.device.CreateTexture2D(&desc, None, Some(&mut textura))? };
        Ok(textura.expect("textura"))
    }
}

/// Escreve os quadros pedidos em BGRA cru no stdout, na ordem dada. O relógio
/// sai zerado: a comparação ignora a faixa do código de barras.
pub fn despejar(largura: u32, altura: u32, modo: u32, indices: &[u32]) -> Result<()> {
    let cena = Cena::nova()?;
    let alvo = cena.textura(largura, altura, D3D11_USAGE_DEFAULT, D3D11_BIND_RENDER_TARGET.0 as u32, 0)?;
    let leitura = cena.textura(largura, altura, D3D11_USAGE_STAGING, 0, D3D11_CPU_ACCESS_READ.0 as u32)?;
    let mut vista = None;
    unsafe { cena.device.CreateRenderTargetView(&alvo, None, Some(&mut vista))? };
    let vista = vista.expect("vista");
    let mut saida = std::io::stdout().lock();
    for &contador in indices {
        let tamanho = [largura as f32, altura as f32];
        cena.desenhar(&vista, &Quadro { contador, relogio: 0, modo, carga: 0, tamanho, folga: [0.0; 2] });
        let mut mapa = D3D11_MAPPED_SUBRESOURCE::default();
        unsafe {
            let (destino, origem): (ID3D11Resource, ID3D11Resource) = (leitura.cast()?, alvo.cast()?);
            cena.context.CopyResource(&destino, &origem);
            cena.context.Map(&destino, 0, D3D11_MAP_READ, 0, Some(&mut mapa))?;
            for y in 0..altura as usize {
                let linha = mapa.pData.cast::<u8>().add(y * mapa.RowPitch as usize);
                let _ = saida.write_all(std::slice::from_raw_parts(linha, largura as usize * 4));
            }
            cena.context.Unmap(&destino, 0);
        }
    }
    Ok(())
}
