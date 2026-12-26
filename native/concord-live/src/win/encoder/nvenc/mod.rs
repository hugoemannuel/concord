//! Encoder das placas NVIDIA, falando direto com o driver (NVENC).

mod api;
mod config;
mod sys;

use std::collections::HashMap;
use std::ffi::{c_void, CStr};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::Arc;
use std::thread::JoinHandle;

use windows::core::Interface;
use windows::Win32::Graphics::Direct3D11::ID3D11Texture2D;

use self::api::{Session, PIC_VER, RECONFIGURE_VER};
use self::config::{codec_guid, encode_config, initialize_params, set_rates, webrtc_qp, Tuning, PRESETS};
use self::sys::*;
use super::{Api, Backend, Codec, Config, Encoded, Sink, Submit, Support, BEST_FIRST};
use crate::win::frame::Frame;
use crate::win::gpu::Gpu;

/// Quadros dentro do encoder ao mesmo tempo. Mais que isso só acumula atraso.
const IN_FLIGHT: usize = 4;
/// Sem uso há tantos quadros, a textura é de um tamanho que a janela já não tem. Bem mais
/// que `IN_FLIGHT`: nenhuma ainda está dentro do encoder.
const FORGET_AFTER: u64 = 64;

fn raw<T: Interface>(object: &T) -> *mut c_void {
    object.as_raw()
}

pub fn supported(gpu: &Gpu) -> Vec<Support> {
    if api::api().is_none() {
        return Vec::new();
    }
    let session = match Session::open(raw(&gpu.device)) {
        Ok(session) => session,
        Err(error) => {
            note!("{error}");
            return Vec::new();
        }
    };
    let guids = session.codecs().unwrap_or_default();
    let has = |codec| {
        let wanted = codec_guid(codec);
        guids.iter().any(|g| (g.Data1, g.Data2, g.Data3, g.Data4) == (wanted.Data1, wanted.Data2, wanted.Data3, wanted.Data4))
    };
    BEST_FIRST
        .into_iter()
        .filter(|&codec| has(codec))
        .map(|codec| {
            let cap = |cap| session.cap(codec_guid(codec), cap).max(0) as u32;
            Support {
                codec,
                api: Api::Nvenc,
                name: name(codec).to_string_lossy().into_owned(),
                max: (cap(NV_ENC_CAPS_WIDTH_MAX), cap(NV_ENC_CAPS_HEIGHT_MAX)),
            }
        })
        .collect()
}

fn name(codec: Codec) -> &'static CStr {
    match codec {
        Codec::H264 => c"NVENC H.264",
        Codec::H265 => c"NVENC H.265",
        Codec::Av1 => c"NVENC AV1",
    }
}

/// Um ponteiro do driver que passa de uma thread para outra.
#[derive(Clone, Copy)]
struct Handle(*mut c_void);
unsafe impl Send for Handle {}

/// Um quadro dentro do encoder. O `Frame` fica preso até sair.
struct Job {
    id: u64,
    output: Handle,
    input: Handle,
    _frame: Arc<Frame>,
}

/// Uma textura já registrada no encoder. Segura a textura (o endereço não pode
/// ser reusado), não o `Frame`: preso, ele nunca voltaria a ficar livre.
struct Registered {
    handle: Handle,
    /// O último quadro que a usou.
    used: u64,
    _texture: ID3D11Texture2D,
}

pub struct Nvenc {
    session: Arc<Session>,
    config: Config,
    tuning: Tuning,
    encode: Box<NV_ENC_CONFIG>,
    registered: HashMap<usize, Registered>,
    /// Quantos quadros já entraram.
    frames: u64,
    outputs: Vec<Handle>,
    free: Receiver<Handle>,
    jobs: Option<Sender<Job>>,
    reader: Option<JoinHandle<()>>,
    _gpu: Arc<Gpu>,
}
unsafe impl Send for Nvenc {}

pub fn open(gpu: Arc<Gpu>, config: Config, sink: Sink) -> Result<Nvenc, String> {
    let session = Arc::new(Session::open(raw(&gpu.device))?);
    let tuning = Tuning::for_config(&config);
    let mut encode = session.preset(codec_guid(config.codec), PRESETS[tuning.preset - 1], tuning.info)?;
    encode_config(&mut encode, &config, &tuning);
    session.initialize(&mut initialize_params(&config, config.fps, &tuning, &mut *encode))?;

    let (free_tx, free) = channel();
    let mut outputs = Vec::new();
    for _ in 0..IN_FLIGHT {
        let output = Handle(session.create_bitstream()?);
        outputs.push(output);
        let _ = free_tx.send(output);
    }
    let (jobs, incoming) = channel();
    let reader = {
        let session = session.clone();
        std::thread::Builder::new()
            .name("nvenc-saida".into())
            .spawn(move || read_outputs(&session, incoming, free_tx, sink))
            .map_err(|e| e.to_string())?
    };
    Ok(Nvenc {
        session,
        config,
        tuning,
        encode,
        registered: HashMap::new(),
        frames: 0,
        outputs,
        free,
        jobs: Some(jobs),
        reader: Some(reader),
        _gpu: gpu,
    })
}

/// Espera cada quadro ficar pronto, na ordem, e entrega.
fn read_outputs(session: &Session, jobs: Receiver<Job>, free: Sender<Handle>, sink: Sink) {
    crate::win::thread::raise_priority();
    for job in jobs {
        let id = job.id;
        let read = session.read(job.output.0, |data, key, qp| sink(Encoded { id, data, key, qp: webrtc_qp(qp) }));
        if let Err(error) = read {
            note!("{error}");
            sink(Encoded { id, data: &[], key: false, qp: -1 });
        }
        session.unmap(job.input.0);
        let _ = free.send(job.output);
    }
}

impl Nvenc {
    fn register(&mut self, frame: &Arc<Frame>) -> Result<Handle, String> {
        let key = raw(&frame.texture) as usize;
        self.frames += 1;
        let used = self.frames;
        if let Some(found) = self.registered.get_mut(&key) {
            found.used = used;
            return Ok(found.handle);
        }
        self.forget_old();
        let handle = Handle(self.session.register(raw(&frame.texture), frame.width, frame.height)?);
        self.registered.insert(key, Registered { handle, used, _texture: frame.texture.clone() });
        Ok(handle)
    }

    /// Solta as texturas dos tamanhos antigos: a reserva não reabre quando a janela muda, e
    /// a cada mudança segurava mais uma leva na memória da placa.
    fn forget_old(&mut self) {
        let (session, frames) = (&self.session, self.frames);
        self.registered.retain(|_, registered| {
            let recent = frames - registered.used < FORGET_AFTER;
            if !recent {
                session.unregister(registered.handle.0);
            }
            recent
        });
    }

    fn encode(&self, input: Handle, output: Handle, id: u64, key: bool) -> Result<(), String> {
        let flags = if key { NV_ENC_PIC_FLAG_FORCEIDR | NV_ENC_PIC_FLAG_OUTPUT_SPSPPS } else { 0 };
        self.session.encode(&mut NV_ENC_PIC_PARAMS {
            version: PIC_VER,
            inputWidth: self.config.width,
            inputHeight: self.config.height,
            inputPitch: self.config.width,
            encodePicFlags: flags as u32,
            inputTimeStamp: id,
            inputBuffer: input.0,
            outputBitstream: output.0,
            bufferFmt: NV_ENC_BUFFER_FORMAT_NV12,
            pictureStruct: NV_ENC_PIC_STRUCT_FRAME,
            ..Default::default()
        })
    }
}

impl Backend for Nvenc {
    fn submit(&mut self, frame: &Arc<Frame>, id: u64, key: bool) -> Result<Submit, String> {
        let Ok(output) = self.free.try_recv() else { return Ok(Submit::Full) };
        let resource = self.register(frame)?;
        let input = Handle(self.session.map(resource.0)?);
        if let Err(error) = self.encode(input, output, id, key) {
            self.session.unmap(input.0);
            return Err(error);
        }
        let job = Job { id, output, input, _frame: frame.clone() };
        self.jobs.as_ref().ok_or("nvenc fechado")?.send(job).map_err(|_| "nvenc: a saída parou")?;
        Ok(Submit::Queued)
    }

    fn rates(&mut self, bitrate: u64, fps: f64) {
        set_rates(&mut self.encode, bitrate, fps, &self.tuning);
        let mut params = NV_ENC_RECONFIGURE_PARAMS {
            version: RECONFIGURE_VER,
            reInitEncodeParams: initialize_params(&self.config, fps, &self.tuning, &mut *self.encode),
            ..Default::default()
        };
        if let Err(error) = self.session.reconfigure(&mut params) {
            note!("{error}");
        }
    }

    fn retimes(&self) -> bool {
        true
    }

    fn name(&self) -> &'static CStr {
        name(self.config.codec)
    }
}

impl Drop for Nvenc {
    fn drop(&mut self) {
        // Sem mais trabalho, a thread de saída lê o que falta e termina.
        self.jobs = None;
        if let Some(reader) = self.reader.take() {
            let _ = reader.join();
        }
        for registered in self.registered.values() {
            self.session.unregister(registered.handle.0);
        }
        for output in &self.outputs {
            self.session.destroy_bitstream(output.0);
        }
    }
}
