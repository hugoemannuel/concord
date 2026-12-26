//! O encoder de uma camada, do ponto de vista do WebRTC: reduz o quadro para o
//! tamanho da camada quando precisa e só repassa mudança de banda que importa.

use std::ffi::CStr;
use std::sync::{Arc, Mutex};
use std::time::Instant;

use super::load::{Overload, Recovery, Stall};
use super::{Backend, Config, Effort, Engine, Sink, Submit};
use crate::win::convert::Converter;
use crate::win::frame::{Crop, Frame, FramePool};
use crate::win::meter::{timed, Stopwatch, METER};
use crate::win::pipeline::now;

/// Abaixo disso a mudança de banda não vale mexer no encoder.
const BITRATE_STEP: f64 = 0.02;

/// O corte ou a redução para uma camada; o conversor é criado só se precisar.
struct Shrink {
    converter: Converter,
    pool: FramePool,
}

type Open = Box<dyn Fn(Config) -> Result<Box<dyn Backend>, String> + Send + Sync>;

struct State {
    /// Vazio só depois de não reabrir de jeito nenhum.
    backend: Option<Box<dyn Backend>>,
    config: Config,
    /// O fps do degrau que já foi seguido; o encoder pode não ter aberto nele.
    step: f64,
    shrink: Option<Shrink>,
    applied: Rates,
    overload: Overload,
    recovery: Recovery,
    /// O modo rápido não abre nesta placa: não insiste.
    no_fast: bool,
    stall: Stall,
    /// Encoder reaberto: o primeiro quadro dele precisa ser quadro-chave.
    needs_key: bool,
}

impl State {
    fn new(backend: Box<dyn Backend>, config: Config) -> Self {
        Self {
            backend: Some(backend),
            config,
            step: config.fps,
            shrink: None,
            applied: Rates { bitrate: config.bitrate, fps: config.fps },
            overload: Overload::default(),
            recovery: Recovery::new(Instant::now()),
            no_fast: false,
            stall: Stall::default(),
            needs_key: false,
        }
    }

    /// O encoder que ficou num fps menor que o do degrau recebe mais quadros do que conta:
    /// com a banda inteira, gastaria o dobro dela.
    fn bitrate(&self) -> u64 {
        (self.applied.bitrate as f64 * (self.config.fps / self.step).min(1.0)) as u64
    }

    fn send_rates(&mut self) {
        let (bitrate, fps) = (self.bitrate(), self.applied.fps);
        if let Some(backend) = &mut self.backend {
            backend.rates(bitrate, fps);
        }
    }

    /// Está no modo rápido por falta de folga, não pelo tamanho do vídeo?
    fn slowed(&self) -> bool {
        let Config { width, height, fps, effort, .. } = self.config;
        effort == Effort::Fast && Effort::for_video(width, height, fps) == Effort::Quality
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
struct Rates {
    bitrate: u64,
    fps: f64,
}

impl Rates {
    /// O que mandar ao encoder: os fps entre metade e o total do combinado. Com a
    /// tela parada chegam poucos quadros; se o encoder contasse com isso, cada
    /// quadro ganharia uma fatia enorme e a volta do movimento estouraria a banda.
    fn asked(bitrate: u64, fps: f64, config: &Config) -> Self {
        Self { bitrate, fps: fps.clamp(config.fps / 2.0, config.fps).round() }
    }

    fn worth(&self, applied: &Rates) -> bool {
        let change = (self.bitrate as f64 - applied.bitrate as f64).abs() / applied.bitrate.max(1) as f64;
        change >= BITRATE_STEP || (self.fps - applied.fps).abs() >= 3.0
    }
}

/// O encoder no fps novo do degrau, e se precisa reabrir para isso: o do Windows só o lê
/// ao abrir, e 4K a 30 e a 60 pedem ajustes diferentes.
fn retimed(config: Config, fps: f64, retimes: bool) -> (Config, bool) {
    let next = config.at(fps);
    (next, !retimes || next.effort != config.effort)
}

pub struct Encoder {
    engine: Arc<Engine>,
    open: Open,
    size: (u32, u32),
    /// O maior fps desta camada.
    limit: f64,
    // O WebRTC chama de uma fila só, mas as estatísticas leem o nome de outra.
    state: Mutex<State>,
    name: &'static CStr,
    /// Só dos quadros no tamanho da live: a camada pequena e a reserva não são medidas.
    watch: Arc<Stopwatch>,
}

impl Encoder {
    /// `config.fps` é o limite da camada; o encoder abre no fps do degrau.
    pub fn open(engine: Arc<Engine>, config: Config, sink: Sink) -> Result<Self, String> {
        let limit = config.fps;
        let config = config.at(engine.fps(limit));
        let watch = Arc::new(Stopwatch::default());
        let open: Open = {
            let (engine, sink) = (engine.clone(), timed(sink, watch.clone()));
            Box::new(move |config| engine.open(config, sink.clone()))
        };
        let backend = open(config)?;
        let name = backend.name();
        let Config { width, height, fps, effort, .. } = config;
        note!("encoder: {} {width}x{height}@{fps} {effort:?}", name.to_string_lossy());
        let state = Mutex::new(State::new(backend, config));
        Ok(Self { engine, open, size: (width, height), limit, state, name, watch })
    }

    pub fn encode(&self, frame: &Arc<Frame>, crop: Crop, id: u64, key: bool) -> Result<Submit, String> {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let state = &mut *state;
        self.follow_step(state)?;
        if state.slowed() && state.recovery.ready(key, Instant::now()) {
            self.go_back(state)?;
        }
        let submitted = self.submit(state, frame, crop, id, key)?;
        let refused = submitted == Submit::Full;
        let now = Instant::now();
        state.recovery.count(refused, now);
        if state.stall.count(refused, now) {
            return Err("o encoder não devolve quadros".into());
        }
        if state.overload.count(refused) && state.config.effort == Effort::Quality && !state.no_fast {
            self.go_fast(state)?;
        }
        Ok(submitted)
    }

    fn submit(&self, state: &mut State, frame: &Arc<Frame>, crop: Crop, id: u64, key: bool) -> Result<Submit, String> {
        let resized;
        let whole = crop == frame.whole() && (frame.width, frame.height) == self.size;
        let frame = if whole {
            frame
        } else {
            match self.shrink(state, frame, crop)? {
                Some(small) => resized = small,
                None => return Ok(Submit::Full),
            }
            &resized
        };
        let backend = state.backend.as_mut().ok_or("encoder fechado")?;
        if whole {
            self.watch.start(id, now());
        }
        let submitted = backend.submit(frame, id, key || state.needs_key)?;
        if whole && submitted == Submit::Full {
            METER.refused.add();
        }
        state.needs_key &= submitted == Submit::Full;
        Ok(submitted)
    }

    /// O degrau mudou de fps: o encoder divide a banda por ele. Com o antigo, a live que
    /// subia de 30 para 60 gastava uma vez e meia o combinado.
    fn follow_step(&self, state: &mut State) -> Result<(), String> {
        let fps = self.engine.fps(self.limit);
        if fps == state.step {
            return Ok(());
        }
        state.step = fps;
        let backend = state.backend.as_ref().ok_or("encoder fechado")?;
        let (config, reopen) = retimed(state.config, fps, backend.retimes());
        if reopen && fps != state.config.fps {
            note!("encoder: agora a {fps} fps");
            return self.reopen(state, config).map(|_| ());
        }
        state.config.fps = fps;
        state.applied.fps = fps;
        state.send_rates();
        Ok(())
    }

    /// O encoder não acompanha: passa para o modo rápido.
    fn go_fast(&self, state: &mut State) -> Result<(), String> {
        note!("encoder: a placa não acompanha, passando para o modo rápido");
        state.recovery.slowed(Instant::now());
        let opened = self.reopen(state, Config { effort: Effort::Fast, ..state.config })?;
        if opened {
            METER.fast.add();
        }
        state.no_fast = !opened;
        Ok(())
    }

    /// A placa voltou a ter folga: capricha de novo.
    fn go_back(&self, state: &mut State) -> Result<(), String> {
        note!("encoder: a placa voltou a ter folga, saindo do modo rápido");
        state.recovery.leave(Instant::now());
        if !self.reopen(state, Config { effort: Effort::Quality, ..state.config })? {
            state.recovery.slowed(Instant::now());
        }
        Ok(())
    }

    /// Outro encoder, com os ajustes de `next` e a mesma banda. `false` = ele não abriu, e a
    /// live segue com os de antes: perder um ajuste é melhor que perder a live.
    fn reopen(&self, state: &mut State, next: Config) -> Result<bool, String> {
        // Fecha antes de abrir: algumas placas só aceitam poucas sessões.
        state.backend = None;
        let before = state.config;
        let bitrate = state.applied.bitrate;
        let opened = (self.open)(Config { bitrate, ..next });
        let changed = opened.is_ok();
        let backend = opened.or_else(|error| {
            note!("encoder: não abriu ({error}), voltando ao que funcionava");
            (self.open)(Config { bitrate, ..before })
        })?;
        state.config = if changed { next } else { before };
        if state.config.fps != before.fps {
            state.applied.fps = state.config.fps;
        }
        state.backend = Some(backend);
        state.needs_key = true;
        // Ele abre contando com o fps cheio, e a fonte pode estar mais lenta.
        state.send_rates();
        Ok(changed)
    }

    /// Solta o encoder: esta camada não sai mais.
    pub fn shut(&self) {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).backend = None;
    }

    /// O pedaço do quadro no tamanho desta camada; `None` = todas as texturas ocupadas.
    fn shrink(&self, state: &mut State, frame: &Frame, crop: Crop) -> Result<Option<Arc<Frame>>, String> {
        let gpu = &self.engine.gpu;
        let shrink = match &mut state.shrink {
            Some(shrink) => shrink,
            empty => empty.insert(Shrink {
                converter: Converter::new(gpu).map_err(|e| e.to_string())?,
                pool: FramePool::default(),
            }),
        };
        let small = shrink.pool.take(gpu, self.size.0, self.size.1).map_err(|e| e.to_string())?;
        if let Some(small) = &small {
            // Do mesmo tamanho é só cortar: passar pelo filtro borraria o texto.
            if (crop.width as u32 & !1, crop.height as u32 & !1) == self.size {
                Converter::cut(gpu, frame, crop, small);
            } else {
                shrink.converter.shrink(gpu, frame, crop, small);
            }
        }
        Ok(small)
    }

    pub fn rates(&self, bitrate: u64, fps: f64) {
        // 0 = camada pausada: o WebRTC para de mandar quadros.
        if bitrate == 0 {
            return;
        }
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let rates = Rates::asked(bitrate, fps, &state.config);
        if rates.worth(&state.applied) {
            state.applied = rates;
            state.send_rates();
        }
    }

    pub fn name(&self) -> &'static CStr {
        self.name
    }
}

#[cfg(test)]
mod tests;
