//! O encoder está acompanhando? Conta os quadros que ele recusa: poucos são soluço, muitos
//! são placa lenta, e todos, por segundos, são encoder travado.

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
}
