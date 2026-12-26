use std::ffi::c_void;
use std::sync::mpsc::{channel, Receiver};
use std::time::Duration;

use super::*;
use crate::win::encoder::role::Role;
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
        open: Box::new(|_| Err("um só".into())),
        size: (config.width, config.height),
        limit: config.fps,
        state: Mutex::new(State::new(Box::new(Stuck { on, released }), config)),
        name: c"preso",
        watch: Arc::default(),
    };
    let encoder = bridge::Layer::new(Some(encoder), Role::Main);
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

/// Uma placa de mentira: anota o que abriu e só abre o que `accepts` deixa.
#[derive(Default)]
struct Card {
    opened: Mutex<Vec<(f64, Effort)>>,
    rates: Mutex<Vec<(u64, f64)>>,
    keys: Mutex<u32>,
    /// Quadros que ela ainda vai recusar.
    busy: Mutex<u32>,
    dead: Mutex<bool>,
}

struct Fake(Arc<Card>);

impl Backend for Fake {
    fn submit(&mut self, _: &Arc<Frame>, _: u64, key: bool) -> Result<Submit, String> {
        if *self.0.dead.lock().unwrap() {
            return Err("a placa parou".into());
        }
        *self.0.keys.lock().unwrap() += u32::from(key);
        let mut busy = self.0.busy.lock().unwrap();
        if *busy > 0 {
            *busy -= 1;
            return Ok(Submit::Full);
        }
        Ok(Submit::Queued)
    }

    fn rates(&mut self, bitrate: u64, fps: f64) {
        self.0.rates.lock().unwrap().push((bitrate, fps));
    }

    fn name(&self) -> &'static CStr {
        c"falso"
    }
}

const FULL_HD: Config =
    Config { width: 640, height: 360, bitrate: 8_000_000, effort: Effort::Quality, ..CONFIG };

/// Um encoder nessa placa e um quadro para mandar.
fn on_card(card: &Arc<Card>, accepts: fn(Config) -> bool) -> (Encoder, Arc<Frame>) {
    let gpu = Arc::new(gpu::Gpu::new(gpu::basic().expect("desenho pelo processador")).unwrap());
    let picture = Arc::new(Frame::new(&gpu.device, FULL_HD.width, FULL_HD.height).unwrap());
    let of = card.clone();
    let open: Open = Box::new(move |config| {
        if !accepts(config) {
            return Err("sem lugar".into());
        }
        of.opened.lock().unwrap().push((config.fps, config.effort));
        Ok(Box::new(Fake(of.clone())))
    });
    let backend = open(FULL_HD).unwrap();
    let encoder = Encoder {
        engine: Arc::new(Engine::new(gpu, Vec::new())),
        open,
        size: (FULL_HD.width, FULL_HD.height),
        limit: FULL_HD.fps,
        state: Mutex::new(State::new(backend, FULL_HD)),
        name: c"falso",
        watch: Arc::default(),
    };
    (encoder, picture)
}

fn send(encoder: &Encoder, picture: &Arc<Frame>, frames: u32, key: bool) {
    for id in 0..frames {
        encoder.encode(picture, picture.whole(), u64::from(id), key).unwrap();
    }
}

/// Regressão: AMD e Intel fecham o encoder para trocar de fps, e se o novo não abria a live
/// acabava.
#[test]
fn encoder_que_nao_abre_no_fps_novo_volta_ao_que_funcionava() {
    let card = Arc::new(Card::default());
    let (encoder, picture) = on_card(&card, |config| config.fps == 60.0);
    encoder.engine.set_fps(30);
    send(&encoder, &picture, 10, false);
    assert_eq!(card.opened.lock().unwrap().len(), 2, "tenta uma vez, não a cada quadro");
    assert_eq!(*card.keys.lock().unwrap(), 1);

    // Ficou em 30 com o degrau em 60: o dobro de quadros não pode gastar o dobro da banda.
    let card = Arc::new(Card::default());
    let (encoder, picture) = on_card(&card, |_| true);
    encoder.engine.set_fps(30);
    send(&encoder, &picture, 1, false);
    let mut stuck = encoder;
    stuck.open = Box::new({
        let card = card.clone();
        move |config| if config.fps == 30.0 { Ok(Box::new(Fake(card.clone()))) } else { Err("sem lugar".into()) }
    });
    stuck.engine.set_fps(60);
    send(&stuck, &picture, 1, false);
    assert_eq!(card.rates.lock().unwrap().last(), Some(&(4_000_000, 30.0)));
}

/// Regressão: o modo rápido não tinha volta.
#[test]
fn a_placa_que_desafogou_sai_do_modo_rapido_com_um_quadro_chave_so() {
    let card = Arc::new(Card::default());
    let (encoder, picture) = on_card(&card, |_| true);
    *card.busy.lock().unwrap() = 12;
    send(&encoder, &picture, 13, false);
    assert_eq!(card.opened.lock().unwrap().last(), Some(&(60.0, Effort::Fast)));
    let keys = *card.keys.lock().unwrap();
    encoder.state.lock().unwrap().recovery = calm_for(Duration::from_secs(61));
    send(&encoder, &picture, 1, false);
    assert_eq!(card.opened.lock().unwrap().len(), 2, "ninguém pediu quadro-chave ainda");
    send(&encoder, &picture, 1, true);
    send(&encoder, &picture, 5, false);
    assert_eq!(card.opened.lock().unwrap().last(), Some(&(60.0, Effort::Quality)));
    assert_eq!((card.opened.lock().unwrap().len(), *card.keys.lock().unwrap()), (3, keys + 1));
}

fn calm_for(time: Duration) -> Recovery {
    Recovery::new(Instant::now().checked_sub(time).expect("computador ligado há mais de um minuto"))
}

#[test]
fn placa_sem_o_modo_rapido_segue_no_normal_sem_insistir() {
    let card = Arc::new(Card::default());
    let (encoder, picture) = on_card(&card, |config| config.effort == Effort::Quality);
    *card.busy.lock().unwrap() = 48;
    send(&encoder, &picture, 60, false);
    assert_eq!(card.opened.lock().unwrap().len(), 2);
}

/// Regressão: a reserva em H.264 (ou a camada de baixo) que parava derrubava a live inteira.
#[test]
fn so_o_principal_que_para_acaba_com_a_live() {
    let answers = |role| {
        let card = Arc::new(Card::default());
        let (encoder, picture) = on_card(&card, |_| true);
        let crop = picture.whole();
        let slot = frame::new_slot(picture);
        let layer: *mut c_void = Box::into_raw(Box::new(bridge::Layer::new(Some(encoder), role))).cast();
        let encode = || unsafe { bridge::encode(layer, slot, &crop, 1, 0) };
        let alive = encode();
        *card.dead.lock().unwrap() = true;
        let answers = [alive, encode(), encode()];
        unsafe {
            bridge::rates(layer, 1_000_000, 30.0);
            bridge::close(layer);
        }
        frame::release_slot(slot);
        answers
    };
    // 0 = aceito, 1 = quadro descartado, -1 = a live acaba, -2 = o processador assume.
    assert_eq!(answers(Role::Main)[..2], [0, -1]);
    assert_eq!(answers(Role::Low), [0, 1, 1]);
    assert_eq!(answers(Role::Backup), [0, -2, 1]);
}

/// Regressão: com todos na camada de 720p a principal fica parada, e a imagem congelava para
/// sempre se a de 720p falhasse, porque nada mais derrubava a live para o Chromium assumir.
#[test]
fn camada_de_baixo_perdida_acaba_com_a_live_se_ninguem_ve_a_principal() {
    let layer: *mut c_void = Box::into_raw(Box::new(bridge::Layer::new(None, Role::Low))).cast();
    let (_, picture) = on_card(&Arc::new(Card::default()), |_| true);
    let crop = picture.whole();
    let slot = frame::new_slot(picture);
    // Com folga: outro teste pode codificar na principal no meio, e a conta recomeça.
    let ended = (0..100).any(|_| unsafe { bridge::encode(layer, slot, &crop, 1, 0) } == -1);
    unsafe { bridge::close(layer) };
    frame::release_slot(slot);
    assert!(ended);
}

/// O número do quadro tem de voltar igual do driver, senão nenhum tempo é contado.
#[test]
#[ignore = "usa a placa deste computador"]
fn o_tempo_no_encoder_e_contado_em_cada_api() {
    use crate::protocol::{CodecChoice, EncoderChoice};
    let choice = Engine::choose(None, EncoderChoice::Auto, CodecChoice::Auto).unwrap();
    for support in choice.encoders.clone() {
        let before = METER.to_json();
        let engine = Arc::new(Engine::new(choice.gpu.clone(), vec![support.clone()]));
        let config = Config { codec: support.codec, width: 1920, height: 1080, ..CONFIG };
        let encoder = Encoder::open(engine, config, Arc::new(|_| {})).unwrap();
        let mut pool = FramePool::default();
        for id in 0..60 {
            if let Some(frame) = pool.take(&choice.gpu, config.width, config.height).unwrap() {
                encoder.encode(&frame, frame.whole(), id, id == 0).unwrap();
            }
            std::thread::sleep(Duration::from_millis(16));
        }
        drop(encoder);
        let after = METER.to_json();
        let count = |key: &str| after[key].as_u64().unwrap() - before[key].as_u64().unwrap();
        let (encoded, refused) = (count("encoded"), count("refused"));
        println!("{}: {encoded} prontos, {refused} recusados, {} us", support.name, count("encodeUs") / encoded.max(1));
        assert!(encoded + refused >= 50, "{}", support.name);
    }
}

/// Na placa de verdade: 60 → 30 → 60 fps, entra no modo rápido e sai dele, sem a imagem travar.
#[test]
#[ignore = "usa a placa deste computador"]
fn reabrir_na_placa_nao_trava_a_imagem() {
    use crate::protocol::{CodecChoice, EncoderChoice};
    use crate::win::encoder::Encoded;
    for api in [EncoderChoice::Nvenc, EncoderChoice::Mf] {
        let engine = Arc::new(Engine::choose(None, api, CodecChoice::H265).unwrap());
        let config = Config { width: 1920, height: 1080, effort: Effort::Quality, ..CONFIG };
        let picture = Arc::new(Frame::new(&engine.gpu.device, config.width, config.height).unwrap());
        let out = Arc::new(Mutex::new(Vec::new()));
        let seen = out.clone();
        let sink = move |encoded: Encoded| seen.lock().unwrap().push((Instant::now(), encoded.key, encoded.data.len()));
        engine.set_fps(60);
        let encoder = Encoder::open(engine.clone(), config, Arc::new(sink)).unwrap();
        let mut id = 0;
        let mut play = |fps: u32, what: &str| {
            // O último de antes fica: a espera conta a troca de encoder.
            let before = out.lock().unwrap().pop();
            *out.lock().unwrap() = Vec::from_iter(before);
            engine.set_fps(fps);
            for _ in 0..fps {
                id += 1;
                encoder.encode(&picture, picture.whole(), id, id == 1).unwrap();
                std::thread::sleep(Duration::from_secs_f64(1.0 / f64::from(fps)));
            }
            let out = out.lock().unwrap();
            let gap = out.windows(2).map(|pair| pair[1].0 - pair[0].0).max().unwrap();
            let new = &out[usize::from(before.is_some())..];
            let (frames, keys) = (new.iter().filter(|o| o.2 > 0).count(), new.iter().filter(|o| o.1).count());
            println!("{api:?} {what}: {frames} de {fps} quadros, {keys} chave, maior espera {} ms", gap.as_millis());
            assert!(frames as u32 >= fps - 8 && keys <= 1 && gap < Duration::from_millis(400));
        };
        play(60, "começo");
        play(30, "desce para 30");
        play(60, "sobe para 60");
        encoder.go_fast(&mut encoder.state.lock().unwrap()).unwrap();
        play(60, "modo rápido");
        encoder.go_back(&mut encoder.state.lock().unwrap()).unwrap();
        play(60, "volta ao normal");
    }
}
