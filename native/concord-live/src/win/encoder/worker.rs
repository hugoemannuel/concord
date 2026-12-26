//! O encoder de uma camada, do ponto de vista do WebRTC: reduz o quadro para o
//! tamanho da camada quando precisa e só repassa mudança de banda que importa.

use std::ffi::CStr;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::{Backend, Config, Effort, Engine, Sink, Submit};
use crate::win::convert::Converter;
use crate::win::frame::{Crop, Frame, FramePool};

/// Abaixo disso a mudança de banda não vale mexer no encoder.
const BITRATE_STEP: f64 = 0.02;

/// O corte ou a redução para uma camada; o conversor é criado só se precisar.
struct Shrink {
    converter: Converter,
    pool: FramePool,
}

struct State {
    /// Vazio só se reabrir no modo rápido falhou.
    backend: Option<Box<dyn Backend>>,
    config: Config,
    shrink: Option<Shrink>,
    applied: Rates,
    overload: Overload,
    stall: Stall,
    /// Encoder reaberto: o primeiro quadro dele precisa ser quadro-chave.
    needs_key: bool,
}

/// Quantos quadros olhar antes de decidir que o encoder não acompanha.
const WINDOW: u32 = 120;
/// Recusados nessa janela para trocar qualidade por velocidade (10%).
const TOO_MANY: u32 = 12;

/// Conta os quadros que o encoder recusou por ainda ter outros na fila: placa
/// antiga, ou dividida com um jogo que também grava.
#[derive(Default, Debug)]
struct Overload {
    seen: u32,
    refused: u32,
}

impl Overload {
    fn count(&mut self, refused: bool) -> bool {
        self.seen += 1;
        self.refused += u32::from(refused);
        let over = self.refused >= TOO_MANY;
        if over || self.seen >= WINDOW {
            *self = Self::default();
        }
        over
    }
}

/// Recusando tudo por este tempo, o encoder travou: nenhum driver avisa isso com erro.
const STALLED: Duration = Duration::from_secs(5);
/// E por tantos quadros seguidos: depois de uma pausa da camada, um só não diz nada.
const STALLED_FRAMES: u32 = 30;

#[derive(Default, Debug)]
struct Stall {
    refused: u32,
    since: Option<Instant>,
}

impl Stall {
    fn count(&mut self, refused: bool, now: Instant) -> bool {
        if !refused {
            *self = Self::default();
            return false;
        }
        self.refused += 1;
        now - *self.since.get_or_insert(now) >= STALLED && self.refused >= STALLED_FRAMES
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
    sink: Sink,
    size: (u32, u32),
    /// O maior fps desta camada.
    limit: f64,
    // O WebRTC chama de uma fila só, mas as estatísticas leem o nome de outra.
    state: Mutex<State>,
    name: &'static CStr,
}

impl Encoder {
    /// `config.fps` é o limite da camada; o encoder abre no fps do degrau.
    pub fn open(engine: Arc<Engine>, config: Config, sink: Sink) -> Result<Self, String> {
        let limit = config.fps;
        let config = config.at(engine.fps(limit));
        let backend = engine.open(config, sink.clone())?;
        let name = backend.name();
        let applied = Rates { bitrate: config.bitrate, fps: config.fps };
        let Config { width, height, fps, effort, .. } = config;
        note!("encoder: {} {width}x{height}@{fps} {effort:?}", name.to_string_lossy());
        let state = State {
            backend: Some(backend),
            config,
            shrink: None,
            applied,
            overload: Overload::default(),
            stall: Stall::default(),
            needs_key: false,
        };
        Ok(Self { engine, sink, size: (width, height), limit, state: Mutex::new(state), name })
    }

    pub fn encode(&self, frame: &Arc<Frame>, crop: Crop, id: u64, key: bool) -> Result<Submit, String> {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let state = &mut *state;
        self.follow_step(state)?;
        let submitted = self.submit(state, frame, crop, id, key)?;
        let refused = submitted == Submit::Full;
        if state.stall.count(refused, Instant::now()) {
            return Err("o encoder não devolve quadros".into());
        }
        if state.overload.count(refused) && state.config.effort == Effort::Quality {
            self.go_fast(state)?;
        }
        Ok(submitted)
    }

    fn submit(&self, state: &mut State, frame: &Arc<Frame>, crop: Crop, id: u64, key: bool) -> Result<Submit, String> {
        let resized;
        let frame = if crop == frame.whole() && (frame.width, frame.height) == self.size {
            frame
        } else {
            match self.shrink(state, frame, crop)? {
                Some(small) => resized = small,
                None => return Ok(Submit::Full),
            }
            &resized
        };
        let backend = state.backend.as_mut().ok_or("encoder fechado")?;
        let submitted = backend.submit(frame, id, key || state.needs_key)?;
        state.needs_key &= submitted == Submit::Full;
        Ok(submitted)
    }

    /// O degrau mudou de fps: o encoder divide a banda por ele. Com o antigo, a live que
    /// subia de 30 para 60 gastava uma vez e meia o combinado.
    fn follow_step(&self, state: &mut State) -> Result<(), String> {
        let fps = self.engine.fps(self.limit);
        if fps == state.config.fps {
            return Ok(());
        }
        let backend = state.backend.as_mut().ok_or("encoder fechado")?;
        let (config, reopen) = retimed(state.config, fps, backend.retimes());
        state.config = config;
        state.applied.fps = fps;
        if reopen {
            note!("encoder: agora a {fps} fps");
            return self.reopen(state);
        }
        backend.rates(state.applied.bitrate, fps);
        Ok(())
    }

    /// O encoder não acompanha: passa para o modo rápido.
    fn go_fast(&self, state: &mut State) -> Result<(), String> {
        note!("encoder: a placa não acompanha, passando para o modo rápido");
        state.config.effort = Effort::Fast;
        self.reopen(state)
    }

    /// Outro encoder, com os ajustes de agora e a mesma banda.
    fn reopen(&self, state: &mut State) -> Result<(), String> {
        // Fecha antes de abrir: algumas placas só aceitam poucas sessões.
        state.backend = None;
        let config = Config { bitrate: state.applied.bitrate, ..state.config };
        let mut backend = self.engine.open(config, self.sink.clone())?;
        // Ele abre contando com o fps cheio, e a fonte pode estar mais lenta.
        backend.rates(state.applied.bitrate, state.applied.fps);
        state.backend = Some(backend);
        state.needs_key = true;
        Ok(())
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
            if let Some(backend) = &mut state.backend {
                backend.rates(rates.bitrate, rates.fps);
            }
        }
    }

    pub fn name(&self) -> &'static CStr {
        self.name
    }
}

#[cfg(test)]
mod tests {
    use std::ffi::c_void;
    use std::sync::mpsc::{channel, Receiver};

    use super::*;
    use crate::win::encoder::{bridge, Codec};
    use crate::win::{frame, freeze, gpu};

    const CONFIG: Config = Config {
        codec: Codec::H265,
        width: 3840,
        height: 2160,
        fps: 60.0,
        bitrate: 20_000_000,
        effort: Effort::Fast,
    };

    #[test]
    fn so_uma_placa_que_nao_acompanha_vai_para_o_modo_rapido() {
        let mut overload = Overload::default();
        assert!(!(0..1200).any(|i| overload.count(i % 20 == 0)), "5% de recusa é soluço");
        assert!((0..WINDOW).any(|i| overload.count(i % 5 == 0)), "20% de recusa é falta de placa");
    }

    #[test]
    fn encoder_que_nao_devolve_nada_e_dado_como_parado() {
        let start = Instant::now();
        let at = |ms: u64| start + Duration::from_millis(ms);
        let mut stall = Stall::default();
        assert!((0..=60).any(|i| stall.count(true, at(i * 100))));
        let mut slow = Stall::default();
        assert!(!(0..600).any(|i| slow.count(i % 20 != 0, at(i * 100))), "lento não é parado");
        let mut paused = Stall::default();
        assert!(!paused.count(true, at(0)) && !paused.count(true, at(60_000)), "só dois quadros");
    }

    /// Um driver que trava numa das chamadas até o teste soltar.
    struct Stuck {
        on: &'static str,
        released: Receiver<()>,
    }

    impl Stuck {
        fn reach(&self, call: &str) {
            if self.on == call {
                let _ = self.released.recv();
            }
        }
    }

    impl Backend for Stuck {
        fn submit(&mut self, _: &Arc<Frame>, _: u64, _: bool) -> Result<Submit, String> {
            self.reach("encode");
            Ok(Submit::Queued)
        }

        fn rates(&mut self, _: u64, _: f64) {
            self.reach("rates");
        }

        fn retimes(&self) -> bool {
            true
        }

        fn name(&self) -> &'static CStr {
            c"preso"
        }
    }

    impl Drop for Stuck {
        fn drop(&mut self) {
            self.reach("close");
        }
    }

    /// O vigia percebe o driver preso nesta chamada do WebRTC?
    fn noticed(on: &'static str) -> bool {
        let (release, released) = channel();
        let gpu = Arc::new(gpu::Gpu::new(gpu::basic().expect("desenho pelo processador")).unwrap());
        let config = Config { width: 640, height: 360, bitrate: 1_000_000, ..CONFIG };
        let picture = Arc::new(Frame::new(&gpu.device, config.width, config.height).unwrap());
        let crop = picture.whole();
        let slot = frame::new_slot(picture);
        let encoder = Encoder {
            engine: Arc::new(Engine::new(gpu, Vec::new())),
            sink: Arc::new(|_| {}),
            size: (config.width, config.height),
            limit: config.fps,
            state: Mutex::new(State {
                backend: Some(Box::new(Stuck { on, released })),
                config,
                shrink: None,
                applied: Rates { bitrate: config.bitrate, fps: config.fps },
                overload: Overload::default(),
                stall: Stall::default(),
                needs_key: false,
            }),
            name: c"preso",
        };
        let encoder = Box::into_raw(Box::new(encoder)) as usize;
        let call = std::thread::spawn(move || unsafe {
            let encoder = encoder as *mut c_void;
            if on == "encode" {
                bridge::encode(encoder, slot, &crop, 1, 0);
            }
            bridge::rates(encoder, 5_000_000, 60.0);
            bridge::close(encoder);
        });
        std::thread::sleep(Duration::from_millis(200));
        let seen = (0..20).any(|_| freeze::look());
        drop(release);
        call.join().unwrap();
        frame::release_slot(slot);
        seen
    }

    /// Regressão: só o `encode` era vigiado; preso na banda nova ou ao fechar, o driver
    /// deixava a live parada para sempre.
    #[test]
    fn o_vigia_percebe_o_driver_preso_em_qualquer_chamada() {
        for call in ["encode", "rates", "close"] {
            assert!(noticed(call), "{call}");
        }
    }

    #[test]
    fn trocar_de_fps_so_reabre_se_precisar() {
        let full_hd = Config { width: 1920, height: 1080, effort: Effort::Quality, ..CONFIG };
        assert_eq!(retimed(full_hd, 30.0, true), (Config { fps: 30.0, ..full_hd }, false));
        assert!(retimed(full_hd, 30.0, false).1, "o do Windows só lê o fps ao abrir");
        // 4K a 30 cabe no modo caprichado; a 60, não.
        assert_eq!(retimed(CONFIG, 30.0, true), (Config { fps: 30.0, effort: Effort::Quality, ..CONFIG }, true));
    }

    #[test]
    fn tela_parada_nao_infla_a_fatia_de_cada_quadro() {
        assert_eq!(Rates::asked(1, 5.0, &CONFIG).fps, 30.0);
        assert_eq!(Rates::asked(1, 59.7, &CONFIG).fps, 60.0);
        assert_eq!(Rates::asked(1, 90.0, &CONFIG).fps, 60.0);
    }

    #[test]
    fn so_mudanca_que_importa_chega_ao_encoder() {
        let applied = Rates { bitrate: 10_000_000, fps: 60.0 };
        assert!(!Rates { bitrate: 10_100_000, fps: 59.0 }.worth(&applied));
        assert!(Rates { bitrate: 9_000_000, fps: 60.0 }.worth(&applied));
        assert!(Rates { bitrate: 10_000_000, fps: 30.0 }.worth(&applied));
    }
}
