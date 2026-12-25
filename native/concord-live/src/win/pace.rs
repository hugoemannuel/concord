//! Quais quadros da captura entram na live. O Windows entrega um por
//! atualização da tela (165 por segundo num monitor de 165 Hz); a live quer os
//! dela espaçados por igual, sem perder o ritmo de uma fonte que já vem nele.

use std::time::Duration;

/// Quanto antes da hora um quadro já serve, em intervalos. Cobre a variação
/// normal de uma fonte no mesmo ritmo da live (60 → 60).
const SLACK: f64 = 0.25;
/// Crédito guardado no máximo: depois de uma pausa sai um quadro, não uma rajada.
const MAX_CREDIT: f64 = 1.5;

#[derive(Debug)]
pub struct Pacer {
    fps: u32,
    credit: f64,
    last: Option<Duration>,
}

impl Pacer {
    pub fn new(fps: u32) -> Self {
        Self { fps, credit: 0.0, last: None }
    }

    pub fn set_fps(&mut self, fps: u32) {
        self.fps = fps;
    }

    /// `at`: a hora em que o quadro apareceu na tela (relógio do sistema).
    pub fn accept(&mut self, at: Duration) -> bool {
        let earned = match self.last {
            Some(last) => at.saturating_sub(last).as_secs_f64() * f64::from(self.fps),
            None => MAX_CREDIT,
        };
        self.last = Some(at);
        self.credit = (self.credit + earned).min(MAX_CREDIT);
        if self.credit < 1.0 - SLACK {
            return false;
        }
        self.credit -= 1.0;
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn accepted(source_hz: f64, fps: u32, seconds: f64, jitter_us: i64) -> Vec<Duration> {
        let mut pacer = Pacer::new(fps);
        (0..(source_hz * seconds) as i64)
            .map(|i| {
                let jitter = if i % 2 == 0 { jitter_us } else { -jitter_us };
                Duration::from_micros((1_000_000 + (i as f64 * 1e6 / source_hz) as i64 + jitter) as u64)
            })
            .filter(|&at| pacer.accept(at))
            .collect()
    }

    #[test]
    fn fonte_no_mesmo_ritmo_passa_inteira_mesmo_tremendo() {
        assert_eq!(accepted(60.0, 60, 10.0, 0).len(), 600);
        assert!(accepted(60.0, 60, 10.0, 1_500).len() >= 598);
    }

    #[test]
    fn monitor_rapido_vira_o_fps_da_live_por_igual() {
        let frames = accepted(165.0, 60, 10.0, 0);
        assert!((598..=602).contains(&frames.len()), "{}", frames.len());
        let longest = frames.windows(2).map(|w| w[1] - w[0]).max().unwrap();
        // No máximo 3 atualizações de 165 Hz entre um quadro e o seguinte, e a folga.
        assert!(longest <= Duration::from_micros(24_500), "{longest:?}");
    }

    #[test]
    fn fonte_lenta_passa_inteira() {
        assert_eq!(accepted(24.0, 60, 5.0, 0).len(), 120);
    }

    #[test]
    fn depois_de_uma_pausa_nao_sai_uma_rajada() {
        let mut pacer = Pacer::new(30);
        let start = Duration::from_secs(1);
        assert!(pacer.accept(start));
        let back = start + Duration::from_secs(20);
        let burst = (0..10).filter(|i| pacer.accept(back + Duration::from_millis(*i))).count();
        assert!(burst <= 2, "{burst}");
    }

    #[test]
    fn mudar_o_fps_vale_na_hora() {
        let mut pacer = Pacer::new(60);
        let at = |i: u64| Duration::from_micros(1_000_000 + i * 16_667);
        (0..60).for_each(|i| assert!(pacer.accept(at(i))));
        pacer.set_fps(30);
        let half = (60..180).filter(|&i| pacer.accept(at(i))).count();
        assert!((59..=62).contains(&half), "{half}");
    }
}
