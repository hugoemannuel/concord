//! A prévia da própria live no app: um JPEG pequeno, poucas vezes por segundo.
//! A redução é na placa; a compressão, numa thread à parte da captura.

use std::sync::mpsc::{sync_channel, SyncSender, TrySendError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use base64::Engine;
use windows::core::Result;
use windows::Win32::Graphics::Direct3D11::ID3D11ShaderResourceView;
use windows::Win32::Graphics::Imaging::*;
use windows::Win32::System::Com::*;

use super::convert::{Converter, Input};
use super::gpu::Gpu;
use super::readback::Staging;
use crate::protocol::Event;
use crate::size::fit;

const MAX_SIZE: (u32, u32) = (1280, 720);
const EVERY: Duration = Duration::from_millis(80);
/// A prévia sai da thread da captura: com a placa cheia por um jogo, cada uma a segurava
/// por dezenas de ms, e a live perdia um quarto dos quadros. Fica com 5% do tempo dela.
const SHARE: u32 = 20;
/// Mas nunca para por mais que isto: um engasgo só não congela a prévia.
const LONGEST_PAUSE: Duration = Duration::from_secs(2);
const JPEG_QUALITY: f32 = 0.8;

struct Pixels {
    data: Vec<u8>,
    size: (u32, u32),
}

pub struct Preview {
    jobs: SyncSender<Pixels>,
    staging: Option<Staging>,
    /// Há uma cópia na placa esperando ser lida.
    pending: bool,
    last: Option<Duration>,
    /// Quanto a prévia que está sendo feita já segurou a captura.
    spent: Duration,
    /// De quanto em quanto tempo sai uma.
    every: Duration,
}

fn pause(spent: Duration) -> Duration {
    (spent * SHARE).clamp(EVERY, LONGEST_PAUSE)
}

impl Preview {
    pub fn new(emit: Arc<dyn Fn(Event) + Send + Sync>) -> std::io::Result<Self> {
        // Um na fila: se a compressão atrasar, a prévia perde quadro, a live não.
        let (jobs, incoming) = sync_channel::<Pixels>(1);
        std::thread::Builder::new().name("previa".into()).spawn(move || {
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            }
            let Ok(factory) = (unsafe {
                CoCreateInstance::<_, IWICImagingFactory>(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)
            }) else {
                return;
            };
            for pixels in incoming {
                match jpeg(&factory, &pixels) {
                    Ok(jpeg) => emit(Event::Preview {
                        jpeg: base64::engine::general_purpose::STANDARD.encode(jpeg),
                        width: pixels.size.0,
                        height: pixels.size.1,
                    }),
                    Err(error) => note!("prévia: {error}"),
                }
            }
        })?;
        Ok(Self { jobs, staging: None, pending: false, last: None, spent: Duration::ZERO, every: EVERY })
    }

    /// Pede a cópia deste quadro; `false` = ainda não (a anterior está a caminho, ou
    /// saiu agora há pouco). Quem lê é o `collect` seguinte, para não esperar a placa.
    pub fn update(
        &mut self,
        gpu: &Gpu,
        converter: &mut Converter,
        source: &ID3D11ShaderResourceView,
        input: Input,
        at: Duration,
    ) -> Result<bool> {
        if self.pending || self.last.is_some_and(|last| at.saturating_sub(last) < self.every) {
            return Ok(false);
        }
        let start = Instant::now();
        let small = converter.draw_preview(gpu, source, input, fit((input.width, input.height), MAX_SIZE))?;
        if self.staging.as_ref().is_none_or(|s| !s.fits(&small)) {
            self.staging = Some(Staging::like(gpu, &small)?);
        }
        if let Some(staging) = &self.staging {
            staging.copy(gpu, &small);
        }
        self.pending = true;
        self.last = Some(at);
        self.spent = start.elapsed();
        Ok(true)
    }

    /// Manda para a compressão a cópia que já ficou pronta.
    pub fn collect(&mut self, gpu: &Gpu) -> Result<()> {
        let (true, Some(staging)) = (self.pending, &self.staging) else { return Ok(()) };
        let start = Instant::now();
        let size = staging.size;
        let pixels = staging.read(gpu, false, |data, pitch| {
            let line = size.0 as usize * 4;
            // Linha a linha: byte a byte, a captura pararia por um quadro inteiro.
            let mut pixels = Vec::with_capacity(line * size.1 as usize);
            data.chunks(pitch).take(size.1 as usize).for_each(|row| pixels.extend_from_slice(&row[..line]));
            pixels
        })?;
        self.spent += start.elapsed();
        if let Some(data) = pixels {
            self.pending = false;
            self.every = pause(self.spent);
            if let Err(TrySendError::Disconnected(_)) = self.jobs.try_send(Pixels { data, size }) {
                note!("prévia: a compressão parou");
            }
        }
        Ok(())
    }
}

fn jpeg(factory: &IWICImagingFactory, pixels: &Pixels) -> Result<Vec<u8>> {
    let (width, height) = pixels.size;
    unsafe {
        let stream = StructuredStorage::CreateStreamOnHGlobal(Default::default(), true)?;
        let encoder = factory.CreateEncoder(&GUID_ContainerFormatJpeg, std::ptr::null())?;
        encoder.Initialize(&stream, WICBitmapEncoderNoCache)?;
        let (mut frame, mut options) = (None, None);
        encoder.CreateNewFrame(&mut frame, &mut options)?;
        let frame: IWICBitmapFrameEncode = frame.expect("quadro");
        if let Some(options) = &options {
            let name: Vec<u16> = "ImageQuality\0".encode_utf16().collect();
            let property = StructuredStorage::PROPBAG2 {
                pstrName: windows::core::PWSTR(name.as_ptr().cast_mut()),
                ..Default::default()
            };
            options.Write(1, &property, &JPEG_QUALITY.into())?;
        }
        frame.Initialize(options.as_ref())?;
        frame.SetSize(width, height)?;
        // O JPEG não guarda transparência: o WIC converte a partir de BGR32.
        let bitmap = factory.CreateBitmapFromMemory(width, height, &GUID_WICPixelFormat32bppBGR, width * 4, &pixels.data)?;
        let mut format = GUID_WICPixelFormat24bppBGR;
        frame.SetPixelFormat(&mut format)?;
        let converted = WICConvertBitmapSource(&format, &bitmap)?;
        frame.WriteSource(&converted, std::ptr::null())?;
        frame.Commit()?;
        encoder.Commit()?;

        let mut size = 0u64;
        stream.Seek(0, STREAM_SEEK_END, Some(&mut size))?;
        stream.Seek(0, STREAM_SEEK_SET, None)?;
        let mut data = vec![0u8; size as usize];
        let mut read = 0;
        stream.Read(data.as_mut_ptr().cast(), size as u32, Some(&mut read)).ok()?;
        data.truncate(read as usize);
        Ok(data)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn com_a_placa_cheia_a_previa_da_a_vez_a_live() {
        assert_eq!(pause(Duration::from_micros(300)), EVERY);
        assert_eq!(pause(Duration::from_millis(40)), Duration::from_millis(800));
        assert_eq!(pause(Duration::from_secs(1)), LONGEST_PAUSE, "regressão: 20 s de prévia parada");
    }
}
