//! Encoder das outras placas (AMD, Intel, Qualcomm) pelo Media Foundation: o
//! fabricante instala o dele junto do driver e o Windows expõe todos igual.

mod annexb;
mod setup;

use std::collections::VecDeque;
use std::ffi::CStr;
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::JoinHandle;
use std::time::Instant;

use windows::core::{Interface, Result as WinResult};
use windows::Win32::Graphics::Direct3D11::ID3D11Texture2D;
use windows::Win32::Media::MediaFoundation::*;

pub use self::setup::supported;
use super::{Backend, Codec, Config, Encoded, Sink, Submit};
use crate::win::frame::Frame;
use crate::win::gpu::Gpu;

/// Quadros dentro do encoder ao mesmo tempo.
const IN_FLIGHT: usize = 5;
/// Há driver que guarda a hora em 1/90000 s e a devolve arredondada (em 100 ns).
const ROUNDING: i64 = 500;

pub(super) fn name(codec: Codec) -> &'static CStr {
    match codec {
        Codec::H264 => c"Media Foundation H.264",
        Codec::H265 => c"Media Foundation H.265",
        Codec::Av1 => c"Media Foundation AV1",
    }
}

/// Um quadro lá dentro; a textura fica presa até ele sair.
struct Job {
    /// A hora dada ao encoder (100 ns): é por ela que a saída se identifica.
    time: i64,
    id: u64,
    _frame: Arc<Frame>,
}

#[derive(Default)]
struct Queue {
    /// Quantos quadros o encoder já disse que aceita.
    wanted: usize,
    /// Esperando a vez (no máximo um: mais que isso só atrasa).
    waiting: Option<(IMFSample, bool)>,
    jobs: VecDeque<Job>,
    failed: bool,
}

struct Shared {
    transform: IMFTransform,
    codec_api: ICodecAPI,
    queue: Mutex<Queue>,
    sink: Sink,
    codec: Codec,
    /// SPS/PPS/VPS, para o encoder que não os repete no quadro-chave.
    headers: Vec<u8>,
}
// Um encoder assíncrono do Media Foundation aceita chamadas de qualquer thread.
unsafe impl Send for Shared {}
unsafe impl Sync for Shared {}

pub struct Mf {
    shared: Arc<Shared>,
    events: Option<JoinHandle<()>>,
    config: Config,
    started: Instant,
    last_time: i64,
    _gpu: Arc<Gpu>,
}
unsafe impl Send for Mf {}

pub fn open(gpu: Arc<Gpu>, config: Config, sink: Sink) -> Result<Mf, String> {
    let ready = setup::create(&gpu, &config).map_err(|e| e.to_string())?;
    let shared = Arc::new(Shared {
        transform: ready.transform,
        codec_api: ready.codec_api,
        queue: Mutex::default(),
        sink,
        codec: config.codec,
        headers: ready.headers,
    });
    let events = {
        let shared = shared.clone();
        std::thread::Builder::new()
            .name("mf-saida".into())
            .spawn(move || shared.pump())
            .map_err(|e| e.to_string())?
    };
    // Montado antes de começar: se não começar, soltar o `Mf` fecha o encoder e a thread.
    let mf = Mf { shared, events: Some(events), config, started: Instant::now(), last_time: -1, _gpu: gpu };
    for message in [MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, MFT_MESSAGE_NOTIFY_START_OF_STREAM] {
        unsafe { mf.shared.transform.ProcessMessage(message, 0) }.map_err(|e| e.to_string())?;
    }
    Ok(mf)
}

/// Quantos dos quadros lá dentro acabaram quando sai um com esta hora.
fn finished(times: impl Iterator<Item = i64>, time: i64) -> usize {
    times.take_while(|&at| at <= time + ROUNDING).count()
}

impl Shared {
    fn queue(&self) -> MutexGuard<'_, Queue> {
        self.queue.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// A thread dos avisos do encoder: pediu quadro, tem quadro pronto, fechou.
    fn pump(&self) {
        crate::win::thread::raise_priority();
        let Ok(events) = self.transform.cast::<IMFMediaEventGenerator>() else { return };
        loop {
            // Encoder fechado (Shutdown) ou placa perdida: erro aqui.
            let Ok(event) = (unsafe { events.GetEvent(MF_EVENT_FLAG_NONE) }) else { break };
            let kind = unsafe { event.GetType() }.unwrap_or_default();
            let step = match MF_EVENT_TYPE(kind as i32) {
                kind if kind == METransformNeedInput => self.wants_input(),
                kind if kind == METransformHaveOutput => self.output(),
                kind if kind == MEError => Err(windows::core::Error::from(MF_E_UNEXPECTED)),
                _ => Ok(()),
            };
            if let Err(error) = step {
                note!("media foundation: {error}");
                break;
            }
        }
        self.queue().failed = true;
    }

    fn wants_input(&self) -> WinResult<()> {
        let mut queue = self.queue();
        queue.wanted += 1;
        match queue.waiting.take() {
            Some((sample, key)) => self.feed(&mut queue, &sample, key),
            None => Ok(()),
        }
    }

    fn feed(&self, queue: &mut Queue, sample: &IMFSample, key: bool) -> WinResult<()> {
        queue.wanted -= 1;
        unsafe {
            if key {
                self.codec_api.SetValue(&CODECAPI_AVEncVideoForceKeyFrame, &1u32.into())?;
            }
            self.transform.ProcessInput(0, sample, 0)
        }
    }

    fn output(&self) -> WinResult<()> {
        let mut buffers = [MFT_OUTPUT_DATA_BUFFER::default()];
        let mut status = 0;
        let result = unsafe { self.transform.ProcessOutput(0, &mut buffers, &mut status) };
        let [buffer] = buffers;
        let sample = std::mem::ManuallyDrop::into_inner(buffer.pSample);
        drop(std::mem::ManuallyDrop::into_inner(buffer.pEvents));
        match result {
            // O encoder ajustou a saída: aceita a dele e segue.
            Err(error) if error.code() == MF_E_TRANSFORM_STREAM_CHANGE => unsafe {
                let kind = self.transform.GetOutputAvailableType(0, 0)?;
                self.transform.SetOutputType(0, &kind, 0)
            },
            Err(error) => Err(error),
            Ok(()) => sample.map_or(Ok(()), |sample| self.deliver(&sample)),
        }
    }

    fn deliver(&self, sample: &IMFSample) -> WinResult<()> {
        let time = unsafe { sample.GetSampleTime()? };
        // Só o que saiu do encoder: quem ficou para trás foi descartado por ele.
        let mut done: Vec<Job> = {
            let jobs = &mut self.queue().jobs;
            let count = finished(jobs.iter().map(|job| job.time), time);
            jobs.drain(..count).collect()
        };
        let Some(job) = done.pop() else { return Ok(()) };
        for dropped in done {
            (self.sink)(Encoded { id: dropped.id, data: &[], key: false, qp: -1 });
        }
        unsafe {
            let key = sample.GetUINT32(&MFSampleExtension_CleanPoint).unwrap_or(0) != 0;
            let qp = sample.GetUINT64(&MFSampleExtension_VideoEncodeQP).map_or(-1, |qp| (qp & 0xffff) as i32);
            let buffer = sample.ConvertToContiguousBuffer()?;
            let (mut data, mut size) = (std::ptr::null_mut(), 0);
            buffer.Lock(&mut data, None, Some(&mut size))?;
            let bytes = std::slice::from_raw_parts(data, size as usize);
            let complete = annexb::with_headers(self.codec, key, bytes, &self.headers);
            (self.sink)(Encoded { id: job.id, data: &complete, key, qp });
            buffer.Unlock()
        }
    }
}

/// O encoder divide a banda pelo fps com que abriu, chegue o que chegar: com um jogo a 30
/// no degrau de 60 gastava só metade. A conta é a do Chromium (`AdjustBitrateToFrameRate`).
fn for_opened_fps(bitrate: u64, opened: f64, fps: f64) -> u64 {
    (bitrate as f64 * opened / fps.max(1.0)) as u64
}

impl Mf {
    fn sample(&mut self, frame: &Frame) -> WinResult<IMFSample> {
        // Hora de verdade, sempre crescente: o controle de banda conta com ela.
        let time = (self.started.elapsed().as_nanos() / 100) as i64;
        self.last_time = time.max(self.last_time + 2 * ROUNDING);
        unsafe {
            let buffer = MFCreateDXGISurfaceBuffer(&ID3D11Texture2D::IID, &frame.texture, 0, false)?;
            buffer.SetCurrentLength(buffer.cast::<IMF2DBuffer>()?.GetContiguousLength()?)?;
            let sample = MFCreateSample()?;
            sample.AddBuffer(&buffer)?;
            sample.SetSampleTime(self.last_time)?;
            sample.SetSampleDuration((10_000_000.0 / self.config.fps) as i64)?;
            Ok(sample)
        }
    }
}

impl Backend for Mf {
    fn submit(&mut self, frame: &Arc<Frame>, id: u64, key: bool) -> Result<Submit, String> {
        let sample = self.sample(frame).map_err(|e| e.to_string())?;
        let mut queue = self.shared.queue();
        if queue.failed {
            return Err("o encoder parou".into());
        }
        if queue.waiting.is_some() || queue.jobs.len() >= IN_FLIGHT {
            return Ok(Submit::Full);
        }
        queue.jobs.push_back(Job { time: self.last_time, id, _frame: frame.clone() });
        if queue.wanted == 0 {
            queue.waiting = Some((sample, key));
            return Ok(Submit::Queued);
        }
        if let Err(error) = self.shared.feed(&mut queue, &sample, key) {
            queue.jobs.pop_back();
            return Err(error.to_string());
        }
        Ok(Submit::Queued)
    }

    fn rates(&mut self, bitrate: u64, fps: f64) {
        let bitrate = for_opened_fps(bitrate, self.config.fps, fps);
        if let Err(error) = setup::set_bitrate(&self.shared.codec_api, bitrate, self.config.fps) {
            note!("media foundation: banda: {error}");
        }
    }

    fn name(&self) -> &'static CStr {
        name(self.config.codec)
    }
}

impl Drop for Mf {
    fn drop(&mut self) {
        unsafe {
            let _ = self.shared.transform.ProcessMessage(MFT_MESSAGE_COMMAND_FLUSH, 0);
            let _ = self.shared.transform.ProcessMessage(MFT_MESSAGE_NOTIFY_END_STREAMING, 0);
            // Acorda a thread dos avisos, que termina.
            if let Ok(shutdown) = self.shared.transform.cast::<IMFShutdown>() {
                let _ = shutdown.Shutdown();
            }
        }
        if let Some(events) = self.events.take() {
            let _ = events.join();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fonte_mais_lenta_que_o_degrau_usa_a_banda_toda() {
        assert_eq!(for_opened_fps(8_000_000, 60.0, 60.0), 8_000_000);
        assert_eq!(for_opened_fps(8_000_000, 60.0, 30.0), 16_000_000);
    }

    #[test]
    fn hora_devolvida_com_arredondamento_ainda_acha_o_quadro() {
        let times = || [0, 166_667, 333_333].into_iter();
        // 166.667 em 1/90000 s, para baixo e para cima.
        assert_eq!(finished(times(), 166_600), 2);
        assert_eq!(finished(times(), 166_711), 2);
        assert_eq!(finished(times(), 0), 1);
    }
}
