//! O tamanho do vídeo quando a janela transmitida muda de tamanho. Cada tamanho
//! novo reabre o encoder; arrastar a borda reabriria dezenas de vezes.

use std::time::Duration;

/// Parado por este tempo: o tamanho novo vale.
const SETTLED: Duration = Duration::from_millis(250);
/// Arrastando sem parar: muda ao menos neste ritmo.
const AT_MOST: Duration = Duration::from_millis(1000);

#[derive(Debug)]
pub struct Resize {
    current: (u32, u32),
    wanted: (u32, u32),
    /// Quando o tamanho pedido mudou pela última vez, e pela primeira.
    changed: Duration,
    started: Duration,
}

impl Resize {
    pub fn new(size: (u32, u32)) -> Self {
        Self { current: size, wanted: size, changed: Duration::ZERO, started: Duration::ZERO }
    }

    /// O tamanho da fonte agora → o tamanho que a live usa.
    pub fn update(&mut self, size: (u32, u32), now: Duration) -> (u32, u32) {
        if size != self.wanted {
            if self.wanted == self.current {
                self.started = now;
            }
            self.wanted = size;
            self.changed = now;
        }
        let waited = |since: Duration| now.saturating_sub(since);
        if self.wanted != self.current && (waited(self.changed) >= SETTLED || waited(self.started) >= AT_MOST) {
            self.current = self.wanted;
        }
        self.current
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(value: u64) -> Duration {
        Duration::from_millis(value)
    }

    #[test]
    fn so_troca_depois_que_a_janela_para() {
        let mut resize = Resize::new((800, 600));
        assert_eq!(resize.update((900, 600), ms(0)), (800, 600));
        assert_eq!(resize.update((910, 600), ms(200)), (800, 600));
        assert_eq!(resize.update((910, 600), ms(400)), (800, 600));
        assert_eq!(resize.update((910, 600), ms(450)), (910, 600));
    }

    #[test]
    fn arrastando_sem_parar_troca_uma_vez_por_segundo() {
        let mut resize = Resize::new((800, 600));
        let mut sizes: Vec<_> = (0..100u32).map(|i| resize.update((801 + i, 600), ms(u64::from(i) * 30))).collect();
        sizes.dedup();
        assert!(sizes.len() <= 4, "{sizes:?}");
    }

    #[test]
    fn voltou_ao_que_era_nao_muda_nada() {
        let mut resize = Resize::new((800, 600));
        resize.update((900, 600), ms(0));
        assert_eq!(resize.update((800, 600), ms(100)), (800, 600));
        assert_eq!(resize.update((800, 600), ms(900)), (800, 600));
    }
}
