//! Compara ajustes de encoder com os mesmos quadros (scripts/bancada-live/encoders.mjs):
//! velocidade máxima, tempo dentro do encoder e o vídeo de saída, para o VMAF.

use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;

use super::{Api, Config, Effort, Encoded, Engine, Submit};
use crate::protocol::{CodecChoice, EncoderChoice};
use crate::win::convert::{Converter, Input};
use crate::win::frame::Frame;
use crate::win::gpu::Gpu;

fn var(name: &str) -> String {
    std::env::var(name).unwrap_or_else(|_| panic!("defina {name}"))
}

fn load(gpu: &Gpu, path: &str, size: (u32, u32)) -> Vec<Arc<Frame>> {
    let mut file = std::fs::File::open(path).unwrap();
    let mut pixels = vec![0u8; (size.0 * size.1 * 4) as usize];
    let mut converter = Converter::new(gpu).unwrap();
    let desc = D3D11_TEXTURE2D_DESC {
        Width: size.0,
        Height: size.1,
        MipLevels: 1,
        ArraySize: 1,
        Format: DXGI_FORMAT_B8G8R8A8_UNORM,
        SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
        Usage: D3D11_USAGE_DEFAULT,
        BindFlags: D3D11_BIND_SHADER_RESOURCE.0 as u32,
        ..Default::default()
    };
    let mut frames = Vec::new();
    while file.read_exact(&mut pixels).is_ok() {
        let data = D3D11_SUBRESOURCE_DATA {
            pSysMem: pixels.as_ptr().cast(),
            SysMemPitch: size.0 * 4,
            ..Default::default()
        };
        let (mut texture, mut view) = (None, None);
        unsafe {
            gpu.device.CreateTexture2D(&desc, Some(&data), Some(&mut texture)).unwrap();
            gpu.device.CreateShaderResourceView(texture.as_ref().unwrap(), None, Some(&mut view)).unwrap();
        }
        let frame = Frame::new(&gpu.device, size.0, size.1).unwrap();
        let input = Input { width: size.0, height: size.1, hdr_white: None };
        converter.draw_nv12(gpu, &view.unwrap(), input, &frame).unwrap();
        frames.push(Arc::new(frame));
    }
    frames
}

#[derive(Default)]
struct Out {
    data: Vec<u8>,
    sizes: Vec<usize>,
    keys: usize,
    sent: HashMap<u64, Instant>,
    inside: Vec<Duration>,
}

fn run(engine: &Engine, config: Config, frames: &[Arc<Frame>], paced: bool) -> (Out, f64) {
    let out = Arc::new(Mutex::new(Out::default()));
    let sink = out.clone();
    let mut backend = engine
        .open(config, Arc::new(move |encoded: Encoded| {
            let mut out = sink.lock().unwrap();
            let sent = out.sent[&encoded.id];
            out.inside.push(sent.elapsed());
            out.data.extend_from_slice(encoded.data);
            out.sizes.push(encoded.data.len());
            out.keys += usize::from(encoded.key);
        }))
        .unwrap();
    let start = Instant::now();
    for (i, frame) in frames.iter().enumerate() {
        if paced {
            let at = Duration::from_secs_f64(i as f64 / config.fps);
            std::thread::sleep(at.saturating_sub(start.elapsed()));
        }
        loop {
            out.lock().unwrap().sent.insert(i as u64, Instant::now());
            match backend.submit(frame, i as u64, i == 0).unwrap() {
                Submit::Queued => break,
                Submit::Full => std::thread::sleep(Duration::from_micros(200)),
            }
        }
    }
    while out.lock().unwrap().sizes.len() < frames.len() && start.elapsed() < Duration::from_secs(20) {
        std::thread::sleep(Duration::from_micros(500));
    }
    let seconds = start.elapsed().as_secs_f64();
    drop(backend);
    let out = std::mem::take(&mut *out.lock().unwrap());
    (out, seconds)
}

/// BANCADA_QUADROS (BGRA cru), BANCADA_TAMANHO (LxA), BANCADA_MBPS (lista),
/// BANCADA_CODECS, BANCADA_APIS, BANCADA_AJUSTES (separados por ;) e BANCADA_PASTA.
#[test]
#[ignore = "mede a placa deste computador"]
fn mede_encoders() {
    let size = var("BANCADA_TAMANHO");
    let (width, height) = size.split_once('x').unwrap();
    let size = (width.parse().unwrap(), height.parse().unwrap());
    let engine = Engine::choose(None, EncoderChoice::Auto, CodecChoice::Auto).unwrap();
    let frames = load(&engine.gpu, &var("BANCADA_QUADROS"), size);
    let (codecs, apis) = (var("BANCADA_CODECS"), var("BANCADA_APIS"));
    let mut index = 0;
    for tuning in var("BANCADA_AJUSTES").split(';') {
        std::env::set_var("SALINHA_ENCODER", tuning);
        for mbps in var("BANCADA_MBPS").split(',') {
            let wanted = engine.encoders.iter().filter(|s| codecs.contains(s.codec.name()) && apis.contains(s.api.name()));
            for support in wanted {
                let only = Engine::new(engine.gpu.clone(), vec![support.clone()]);
                let config = Config {
                    codec: support.codec,
                    width: size.0,
                    height: size.1,
                    fps: 60.0,
                    bitrate: (mbps.parse::<f64>().unwrap() * 1e6) as u64,
                    effort: Effort::for_video(size.0, size.1, 60.0),
                };
                let (fast, seconds) = run(&only, config, &frames, false);
                let (mut out, _) = run(&only, config, &frames, true);
                out.inside.sort();
                let file = format!("{}/{index}.bin", var("BANCADA_PASTA"));
                std::fs::File::create(&file).unwrap().write_all(&out.data).unwrap();
                let biggest = out.sizes.iter().skip(10).max().copied().unwrap_or(0);
                let mean = out.sizes.iter().sum::<usize>() / out.sizes.len().max(1);
                println!(
                    r#"MEDIDA {{"arquivo":"{file}","ajuste":"{tuning}","api":"{}","codec":"{}","mbpsPedido":{mbps},"mbps":{:.2},"fpsMaximo":{:.0},"msMediano":{:.1},"msP95":{:.1},"chaves":{},"maiorSobreMedia":{:.1}}}"#,
                    support.api.name(),
                    support.codec.name(),
                    out.sizes.iter().sum::<usize>() as f64 * 8.0 * 60.0 / frames.len() as f64 / 1e6,
                    fast.sizes.len() as f64 / seconds,
                    out.inside[out.inside.len() / 2].as_secs_f64() * 1e3,
                    out.inside[out.inside.len() * 95 / 100].as_secs_f64() * 1e3,
                    out.keys,
                    biggest as f64 / mean.max(1) as f64,
                );
                index += 1;
            }
        }
    }
}

/// Regressão: usado o encoder do Windows uma vez, o NVENC recusava abrir até a live acabar.
#[test]
#[ignore = "precisa de uma placa NVIDIA"]
fn nvenc_abre_depois_do_media_foundation_sem_atrapalhar_o_dele() {
    let engine = Engine::choose(None, EncoderChoice::Nvenc, CodecChoice::Auto).unwrap();
    let everything = Engine::choose(None, EncoderChoice::Auto, CodecChoice::Auto).unwrap().encoders;
    let config = Config::new(super::Codec::H264, (1920, 1080), 60.0, 8_000_000);
    let picture = Arc::new(Frame::new(&engine.gpu.device, config.width, config.height).unwrap());
    let open = |api| {
        let encoders = everything.iter().filter(|s| s.api == api).cloned().collect();
        let done = Arc::new(AtomicU32::new(0));
        let count = done.clone();
        let sink = move |encoded: Encoded| {
            count.fetch_add(u32::from(!encoded.data.is_empty()), Ordering::Relaxed);
        };
        let backend = Engine::new(engine.gpu.clone(), encoders).open(config, Arc::new(sink));
        (backend.unwrap_or_else(|error| panic!("{api:?}: {error}")), done)
    };
    let mut running: Vec<_> = [Api::Nvenc, Api::Mf, Api::Nvenc].map(open).into();
    for id in 0..60 {
        for (backend, _) in &mut running {
            backend.submit(&picture, id, id == 0).unwrap();
        }
        std::thread::sleep(Duration::from_millis(16));
    }
    let frames: Vec<_> = running.iter().map(|(_, done)| done.load(Ordering::Relaxed)).collect();
    println!("quadros de cada um: {frames:?}");
    assert!(frames.iter().all(|&frames| frames >= 50));
}
