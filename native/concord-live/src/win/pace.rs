//! Quais quadros da captura entram na live, e a hora de cada um.
//!
//! O Windows entrega um por atualização da tela (165 por segundo num monitor de 165
//! Hz), e a live quer os dela espaçados por igual. Com taxa variável (G-Sync) numa
//! janela que não cobre o monitor, uma fonte de 60 por segundo chega em rajadas: dois
//! quadros em 2 ms e um buraco de 35. São todos bons, só a hora é que treme: entram
//! todos, com a hora do ritmo da fonte, e o WebRTC de quem assiste mostra por igual.

use std::time::Duration;

/// Quanto antes da hora um quadro já serve, em intervalos. Cobre a variação
/// normal de uma fonte no mesmo ritmo da live (60 → 60).
const SLACK: f64 = 0.25;
/// Crédito guardado no máximo: a maior rajada, em quadros.
const MAX_CREDIT: f64 = 3.0;
/// O crédito de quem começa ou volta de uma pausa: sai um quadro, não uma rajada.
const FRESH_CREDIT: f64 = 1.5;
/// Sem quadro novo por este tempo, a fonte parou: o ritmo de antes não vale mais.
const PAUSE: f64 = 0.1;
/// Quanto da diferença entre a hora prevista e a real entra na hora do quadro e no
/// ritmo estimado. O ritmo muda devagar: um filtro alfa-beta criticamente amortecido.
const PHASE_GAIN: f64 = 0.15;
const PERIOD_GAIN: f64 = 0.012;
/// Atrasado assim da hora prevista, em intervalos da fonte, ela ficou mais lenta.
const LOST: f64 = 3.0;
/// Adiantado assim, em intervalos da live, ela acelerou: a hora prevista está no futuro,
/// e cada quadro a levaria mais longe. O WebRTC corta a hora futura e guarda o desvio
/// até o fim da live, e o som sai atrasado.
const EARLY: f64 = 1.5;

/// O ritmo da fonte, em segundos.
#[derive(Debug, Clone, Copy)]
struct Rhythm {
    last: f64,
    period: f64,
}

#[derive(Debug)]
pub struct Pacer {
    fps: u32,
    credit: f64,
    /// A hora real do último quadro que chegou, e a do último que entrou.
    arrived: Option<f64>,
    entered: Option<f64>,
    rhythm: Option<Rhythm>,
}

impl Pacer {
    pub fn new(fps: u32) -> Self {
        Self { fps, credit: FRESH_CREDIT, arrived: None, entered: None, rhythm: None }
    }

    pub fn set_fps(&mut self, fps: u32) {
        if self.fps != fps {
            self.fps = fps;
            self.rhythm = None;
        }
    }

    /// `at`: a hora em que o quadro apareceu na tela (relógio do sistema). Volta a hora
    /// dele na live, ou `None` se ele sobra.
    pub fn accept(&mut self, at: Duration) -> Option<Duration> {
        let at = at.as_secs_f64();
        let gap = self.arrived.replace(at).map(|last| (at - last).max(0.0));
        match gap {
            Some(gap) if gap < PAUSE => self.credit = (self.credit + gap * f64::from(self.fps)).min(MAX_CREDIT),
            _ => {
                self.credit = FRESH_CREDIT;
                self.rhythm = None;
            }
        }
        if self.credit < 1.0 - SLACK {
            return None;
        }
        self.credit -= 1.0;
        let since = self.entered.replace(at).map(|last| at - last);
        Some(Duration::from_secs_f64(self.steady(at, since)))
    }

    /// A hora do quadro no ritmo da fonte.
    fn steady(&mut self, at: f64, since: Option<f64>) -> f64 {
        let interval = 1.0 / f64::from(self.fps.max(1));
        let next = match self.rhythm {
            None => Rhythm { last: at, period: interval },
            Some(Rhythm { last, period }) => {
                let expected = last + period;
                let error = at - expected;
                if error < -EARLY * interval {
                    Rhythm { last: at.max(last + 0.001), period: interval }
                } else if error > LOST * period {
                    Rhythm { last: at, period: since.unwrap_or(interval).clamp(interval, PAUSE) }
                } else {
                    let period = (period + PERIOD_GAIN * error).clamp(interval, PAUSE);
                    Rhythm { last: expected + PHASE_GAIN * error, period }
                }
            }
        };
        self.rhythm = Some(next);
        next.last
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Os intervalos (ms) de uma janela de 60 quadros por segundo num monitor de 165 Hz
    /// com G-Sync, como o Windows os entregou.
    const UNEVEN: [f64; 29] = [
        4.2, 12.0, 18.2, 35.3, 1.6, 12.0, 18.2, 28.7, 7.0, 24.1, 22.4, 8.2, 11.3, 24.2, 23.0, 10.1, 7.3, 18.0, 22.6,
        12.1, 18.3, 11.9, 39.6, 17.7, 7.6, 20.0, 24.7, 22.9, 8.6,
    ];

    fn steps(intervals_ms: impl IntoIterator<Item = f64>) -> Vec<Duration> {
        let mut at = 1.0;
        intervals_ms.into_iter().map(|ms| { at += ms / 1e3; Duration::from_secs_f64(at) }).collect()
    }

    fn accepted(source_hz: f64, fps: u32, seconds: f64, jitter_ms: f64) -> Vec<Duration> {
        let mut pacer = Pacer::new(fps);
        let jitter = |i: usize| if i % 2 == 0 { 2.0 * jitter_ms } else { -2.0 * jitter_ms };
        let source = steps((0..(source_hz * seconds) as usize).map(|i| 1e3 / source_hz + jitter(i)));
        source.into_iter().filter_map(|at| pacer.accept(at)).collect()
    }

    fn gaps(times: &[Duration]) -> Vec<f64> {
        times.windows(2).map(|w| (w[1].as_secs_f64() - w[0].as_secs_f64()) * 1e3).collect()
    }

    #[test]
    fn fonte_no_mesmo_ritmo_passa_inteira_mesmo_tremendo() {
        assert_eq!(accepted(60.0, 60, 10.0, 0.0).len(), 600);
        assert!(accepted(60.0, 60, 10.0, 1.5).len() >= 598);
    }

    #[test]
    fn rajadas_da_taxa_variavel_passam_inteiras_e_por_igual() {
        let mut pacer = Pacer::new(60);
        let source = steps(UNEVEN.into_iter().cycle().take(600));
        let frames: Vec<_> = source.iter().filter_map(|&at| pacer.accept(at)).collect();
        assert!(frames.len() >= 595, "{}", frames.len());
        let steady = &frames[60..];
        let (shortest, longest) = gaps(steady).into_iter().fold((f64::MAX, 0.0_f64), |(a, b), g| (a.min(g), b.max(g)));
        assert!(shortest > 10.0 && longest < 25.0, "{shortest} a {longest} ms");
        // A hora não se afasta da real: o som continua junto.
        let off = source.last().unwrap().as_secs_f64() - frames.last().unwrap().as_secs_f64();
        assert!(off.abs() < 0.035, "{off}");
    }

    #[test]
    fn monitor_rapido_vira_o_fps_da_live_por_igual() {
        let frames = accepted(165.0, 60, 10.0, 0.0);
        assert!((598..=602).contains(&frames.len()), "{}", frames.len());
        let longest = gaps(&frames[60..]).into_iter().fold(0.0, f64::max);
        assert!(longest <= 18.5, "{longest}");
    }

    #[test]
    fn fonte_lenta_passa_inteira_no_ritmo_dela() {
        let frames = accepted(24.0, 60, 5.0, 0.0);
        assert_eq!(frames.len(), 120);
        assert!(gaps(&frames[20..]).into_iter().all(|gap| (gap - 1e3 / 24.0).abs() < 2.0));
    }

    /// Regressão: a hora ia a 200 ms no futuro. O WebRTC a corta e guarda o desvio, e o som
    /// ficava atrasado até o fim da live.
    #[test]
    fn um_engasgo_ou_uma_fase_lenta_nao_adianta_a_hora() {
        let steady = |hz: f64, seconds: f64| std::iter::repeat_n(1e3 / hz, (hz * seconds) as usize);
        let ahead = |middle: Vec<f64>| {
            let mut pacer = Pacer::new(60);
            let source = steps(steady(60.0, 2.0).chain(middle).chain(steady(60.0, 2.0)));
            let ahead = |at: Duration, due: Duration| due.as_secs_f64() - at.as_secs_f64();
            source.iter().filter_map(|&at| pacer.accept(at).map(|due| ahead(at, due))).fold(0.0, f64::max)
        };
        for slow_ms in [40.0, 50.0, 67.0, 83.0, 99.0] {
            assert!(ahead(vec![slow_ms]) < 0.025, "{slow_ms} ms: {}", ahead(vec![slow_ms]));
        }
        for hz in [15.0, 20.0, 24.0, 30.0, 45.0] {
            let slow: Vec<f64> = steady(hz, 3.0).collect();
            assert!(ahead(slow.clone()) < 0.025, "{hz} fps: {}", ahead(slow));
        }
    }

    #[test]
    fn a_hora_nunca_volta() {
        let mut pacer = Pacer::new(60);
        let mixed = UNEVEN.into_iter().chain([90.0, 6.0, 6.0, 300.0, 2.0]).cycle().take(2000);
        let frames: Vec<_> = steps(mixed).into_iter().filter_map(|at| pacer.accept(at)).collect();
        assert!(gaps(&frames).into_iter().all(|gap| gap > 0.0));
    }

    #[test]
    fn depois_de_uma_pausa_nao_sai_uma_rajada() {
        let mut pacer = Pacer::new(30);
        let start = Duration::from_secs(1);
        assert_eq!(pacer.accept(start), Some(start));
        let back = start + Duration::from_secs(20);
        let burst = (0..10).filter_map(|i| pacer.accept(back + Duration::from_millis(i))).count();
        assert!(burst <= 2, "{burst}");
    }

    #[test]
    fn mudar_o_fps_vale_na_hora() {
        let mut pacer = Pacer::new(60);
        let at = |i: u64| Duration::from_micros(1_000_000 + i * 16_667);
        (0..60).for_each(|i| assert!(pacer.accept(at(i)).is_some()));
        pacer.set_fps(30);
        let half = (60..180).filter(|&i| pacer.accept(at(i)).is_some()).count();
        assert!((59..=62).contains(&half), "{half}");
    }
}
