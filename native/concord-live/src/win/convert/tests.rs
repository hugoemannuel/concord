use super::*;
use crate::win::gpu::adapters;
use crate::win::readback::i420;

const RGB: DXGI_FORMAT = DXGI_FORMAT_B8G8R8A8_UNORM;
const HDR: DXGI_FORMAT = DXGI_FORMAT_R16G16B16A16_FLOAT;

/// Sem placa nem o desenho pelo processador (contêiner), não há o que conferir.
fn gpu() -> Option<Gpu> {
    adapters(None).into_iter().find_map(|adapter| Gpu::new(adapter).ok())
}

fn view(gpu: &Gpu, format: DXGI_FORMAT, size: (u32, u32), pixels: &[u8]) -> ID3D11ShaderResourceView {
    let desc = D3D11_TEXTURE2D_DESC {
        Width: size.0,
        Height: size.1,
        MipLevels: 1,
        ArraySize: 1,
        Format: format,
        SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
        Usage: D3D11_USAGE_DEFAULT,
        BindFlags: D3D11_BIND_SHADER_RESOURCE.0 as u32,
        ..Default::default()
    };
    let data = D3D11_SUBRESOURCE_DATA {
        pSysMem: pixels.as_ptr().cast(),
        SysMemPitch: pixels.len() as u32 / size.1,
        ..Default::default()
    };
    let (mut texture, mut view) = (None, None);
    unsafe {
        gpu.device.CreateTexture2D(&desc, Some(&data), Some(&mut texture)).unwrap();
        gpu.device.CreateShaderResourceView(texture.as_ref().unwrap(), None, Some(&mut view)).unwrap();
    }
    view.unwrap()
}

/// A captura `pixels` → um quadro da live.
fn drawn(gpu: &Gpu, source: &ID3D11ShaderResourceView, from: (u32, u32), white: Option<f32>, to: (u32, u32)) -> Frame {
    let output = Frame::new(&gpu.device, to.0, to.1).unwrap();
    let input = Input { width: from.0, height: from.1, hdr_white: white };
    Converter::new(gpu).unwrap().draw_nv12(gpu, source, input, &output).unwrap();
    output
}

/// Os planos Y, U e V de um quadro.
fn planes(gpu: &Gpu, frame: &Frame) -> [Vec<u8>; 3] {
    let (width, height) = (frame.width as usize, frame.height as usize);
    let half = width / 2;
    let mut planes = [vec![0u8; width * height], vec![0; half * height / 2], vec![0; half * height / 2]];
    let [y, u, v] = &mut planes;
    let pointers = [(y.as_mut_ptr(), width), (u.as_mut_ptr(), half), (v.as_mut_ptr(), half)];
    i420(gpu, &mut None, frame, pointers, (frame.width, frame.height)).unwrap();
    planes
}

/// Uma imagem de uma cor só (BGRA) → o Y, U e V do meio dela.
fn color(color: [u8; 4], source: (u32, u32), target: (u32, u32)) -> Option<[u8; 3]> {
    let gpu = gpu()?;
    let pixels = color.repeat((source.0 * source.1) as usize);
    let frame = drawn(&gpu, &view(&gpu, RGB, source, &pixels), source, None, target);
    Some(planes(&gpu, &frame).map(|plane| plane[plane.len() / 2 + 1]))
}

fn close(found: Option<[u8; 3]>, wanted: [u8; 3]) {
    let Some(found) = found else { return };
    assert!(found.iter().zip(wanted).all(|(&a, b)| a.abs_diff(b) <= 1), "{found:?} != {wanted:?}");
}

/// Linhas de 1 pixel, preta e branca: o que há de mais fino num texto.
fn stripes((width, height): (u32, u32)) -> Vec<u8> {
    (0..height).flat_map(|y| [if y % 2 == 0 { 0 } else { 255 }; 4].repeat(width as usize)).collect()
}

/// As linhas seguem uma preta (16) e uma branca (235)?
fn crisp(luma: &[u8], width: usize) -> bool {
    luma.chunks(width).enumerate().all(|(y, row)| row.iter().all(|&p| p.abs_diff(if y % 2 == 0 { 16 } else { 235 }) <= 1))
}

/// Valores da tabela BT.709 de faixa limitada: errar a matriz ou a faixa
/// deixa a live lavada ou escura para quem assiste.
#[test]
fn cores_em_bt709_de_faixa_limitada() {
    close(color([255, 255, 255, 255], (64, 64), (64, 64)), [235, 128, 128]);
    close(color([0, 0, 0, 255], (64, 64), (64, 64)), [16, 128, 128]);
    close(color([0, 0, 255, 255], (64, 64), (64, 64)), [63, 102, 240]);
    close(color([255, 0, 0, 255], (64, 64), (64, 64)), [32, 240, 118]);
}

#[test]
fn reduzir_nao_muda_a_cor() {
    close(color([0, 255, 0, 255], (128, 96), (52, 38)), [173, 42, 26]);
}

/// Regressão: espremer 1 pixel borrava o texto de toda janela de lado ímpar.
#[test]
fn janela_de_lado_impar_perde_uma_linha_e_nao_a_nitidez() {
    let Some(gpu) = gpu() else { return };
    let size = (65, 67);
    let frame = drawn(&gpu, &view(&gpu, RGB, size, &stripes(size)), size, None, (64, 66));
    assert!(crisp(&planes(&gpu, &frame)[0], 64));
}

#[test]
fn camada_do_mesmo_tamanho_do_pedaco_so_corta() {
    let Some(gpu) = gpu() else { return };
    let size = (64, 64);
    let source = drawn(&gpu, &view(&gpu, RGB, size, &stripes(size)), size, None, size);
    let layer = Frame::new(&gpu.device, 60, 56).unwrap();
    Converter::cut(&gpu, &source, Crop { x: 2, y: 5, width: 60, height: 57 }, &layer);
    assert!(crisp(&planes(&gpu, &layer)[0], 60));
}

/// Metade de cima preta, metade de baixo branca: reduzir só a de baixo dá branco.
#[test]
fn camada_menor_reduz_so_o_pedaco() {
    let Some(gpu) = gpu() else { return };
    let size = (64, 64);
    let pixels: Vec<u8> = (0..64).flat_map(|y| [if y < 32 { 0 } else { 255 }; 4].repeat(64)).collect();
    let source = drawn(&gpu, &view(&gpu, RGB, size, &pixels), size, None, size);
    let layer = Frame::new(&gpu.device, 32, 14).unwrap();
    let crop = Crop { x: 0, y: 34, width: 64, height: 28 };
    Converter::new(&gpu).unwrap().shrink(&gpu, &source, crop, &layer);
    assert!(planes(&gpu, &layer)[0].iter().all(|&p| p.abs_diff(235) <= 1));
}

/// 2,5 em scRGB (200 nits), o branco do SDR no padrão do Windows.
#[test]
fn num_monitor_hdr_o_branco_dos_programas_segue_branco() {
    let Some(gpu) = gpu() else { return };
    let half = |value: u16| value.to_le_bytes();
    let pixel = [half(0x4100), half(0x4100), half(0x4100), half(0x3c00)].concat();
    let frame = drawn(&gpu, &view(&gpu, HDR, (64, 64), &pixel.repeat(64 * 64)), (64, 64), Some(2.5), (64, 64));
    assert!((229..=235).contains(&planes(&gpu, &frame)[0][100]));
}

/// Máquina virtual ou sem driver: o Windows desenha pelo processador.
#[test]
fn sem_driver_de_video_a_live_tambem_captura() {
    let Some(basic) = crate::win::gpu::basic() else { return };
    let gpu = Gpu::new(basic).unwrap();
    let size = (64, 64);
    let frame = drawn(&gpu, &view(&gpu, RGB, size, &stripes(size)), size, None, size);
    assert!(crisp(&planes(&gpu, &frame)[0], 64));
}
