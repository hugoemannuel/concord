//! O encoder está acompanhando? Conta os quadros que ele recusa: poucos são soluço, muitos
//! são placa lenta, e todos, por segundos, são encoder travado. Sem nenhum por um bom tempo,
//! a placa voltou a ter folga.

use std::time::{Duration, Instant};

/// Quantos quadros olhar antes de decidir que o encoder não acompanha.
const WINDOW: u32 = 120;
/// Recusados nessa janela para trocar qualidade por velocidade (10%).
const TOO_MANY: u32 = 12;

/// Conta os quadros que o encoder recusou por ainda ter outros na fila: placa
/// antiga, ou dividida com um jogo que também grava.
#[derive(Default, Debug)]
pub struct Overload {
    seen: u32,
    refused: u32,
}

impl Overload {
    pub fn count(&mut self, refused: bool) -> bool {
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
pub struct Stall {
    refused: u32,
    since: Option<Instant>,
}

impl Stall {
    pub fn count(&mut self, refused: bool, now: Instant) -> bool {
        if !refused {
            *self = Self::default();
            return false;
        }
        self.refused += 1;
        now - *self.since.get_or_insert(now) >= STALLED && self.refused >= STALLED_FRAMES
    }
}

/// Sem recusar nenhum quadro por este tempo, a placa voltou a ter folga.
const CALM: Duration = Duration::from_secs(60);
/// Voltou e não aguentou nem isto: a próxima tentativa espera o dobro.
const RELAPSE: Duration = Duration::from_secs(10 * 60);
const LONGEST: Duration = Duration::from_secs(15 * 60);
/// A volta reabre o encoder, e isso pede um quadro-chave: espera um que alguém já pediu
/// (quem entrou para assistir), mas não para sempre.
const PATIENCE: Duration = Duration::from_secs(4 * 60);

/// Quando sair do modo rápido.
#[derive(Debug)]
pub struct Recovery {
    wait: Duration,
    calm_since: Instant,
    left: Option<Instant>,
}

impl Recovery {
    pub fn new(now: Instant) -> Self {
        Self { wait: CALM, calm_since: now, left: None }
    }

    /// Entrou no modo rápido (ou não conseguiu sair dele).
    pub fn slowed(&mut self, now: Instant) {
        let relapse = self.left.is_some_and(|left| now - left < RELAPSE);
        self.wait = if relapse { (self.wait * 2).min(LONGEST) } else { CALM };
        self.calm_since = now;
    }

    pub fn count(&mut self, refused: bool, now: Instant) {
        if refused {
            self.calm_since = now;
        }
    }

    /// `key`: este quadro já vai ser um quadro-chave.
    pub fn ready(&self, key: bool, now: Instant) -> bool {
        let calm = now - self.calm_since;
        calm >= self.wait && (key || calm >= self.wait + PATIENCE)
    }

    /// Vai sair do modo rápido.
    pub fn leave(&mut self, now: Instant) {
        self.left = Some(now);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
    #[test]
    fn a_volta_do_modo_rapido_espera_folga_e_aproveita_o_quadro_chave_de_alguem() {
        let start = Instant::now();
        let at = |seconds: u64| start + Duration::from_secs(seconds);
        let mut recovery = Recovery::new(start);
        recovery.slowed(at(0));
        assert!(!recovery.ready(true, at(59)));
        recovery.count(true, at(50));
        assert!(!recovery.ready(true, at(100)), "a recusa recomeça a conta");
        assert!(recovery.ready(true, at(110)));
        assert!(!recovery.ready(false, at(110)), "ninguém pediu quadro-chave");
        assert!(recovery.ready(false, at(110 + 240)));
    }

    #[test]
    fn placa_que_nao_aguenta_a_volta_tenta_cada_vez_menos() {
        let start = Instant::now();
        let at = |seconds: u64| start + Duration::from_secs(seconds);
        let mut recovery = Recovery::new(start);
        recovery.slowed(at(0));
        recovery.leave(at(60));
        recovery.slowed(at(70));
        assert!(!recovery.ready(true, at(70 + 119)));
        assert!(recovery.ready(true, at(70 + 120)));
        // Muito tempo bem: a conta recomeça.
        recovery.leave(at(200));
        recovery.slowed(at(200 + 600));
        assert!(recovery.ready(true, at(800 + 60)));
    }
}
