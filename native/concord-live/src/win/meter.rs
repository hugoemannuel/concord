//! Os contadores do motor para a telemetria (ADR 0136): quantos quadros e quanto tempo em
//! cada etapa, e onde se perderam. Só somas em atômicos, lidas junto do getStats(): nada
//! aqui espera nem falha. O processo é uma live só, então é um contador só.

use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::sync::Arc;
use std::time::Duration;

use serde_json::{json, Value};

use super::encoder::{Encoded, Sink};
use super::pipeline::now;

/// Os quadros que passaram por uma etapa e o tempo somado deles.
pub struct Stage {
    frames: AtomicU64,
    micros: AtomicU64,
}

impl Stage {
    const fn new() -> Self {
        Self { frames: AtomicU64::new(0), micros: AtomicU64::new(0) }
    }

    pub fn add(&self, spent: Duration) {
        self.frames.fetch_add(1, Relaxed);
        self.micros.fetch_add(spent.as_micros() as u64, Relaxed);
    }
}

/// Quantas vezes algo aconteceu.
pub struct Times(AtomicU64);

impl Times {
    const fn new() -> Self {
        Self(AtomicU64::new(0))
    }

    pub fn add(&self) {
        self.0.fetch_add(1, Relaxed);
    }
}

pub struct Meter {
    /// Quadros novos da fonte, e quanto cada um esperou desde que apareceu na tela.
    pub captured: Stage,
    /// Convertidos, e quanto custou mandar converter (a placa termina depois, e essa espera
    /// aparece no encoder).
    pub converted: Stage,
    /// Codificados no tamanho da live, da entrega à placa até o vídeo pronto.
    pub encoded: Stage,
    /// Quadros que não saíram: todas as texturas estavam ocupadas.
    pub busy: Times,
    /// Quadros que o encoder recusou (fila cheia) ou descartou.
    pub refused: Times,
    /// Passou para o modo rápido: a placa não acompanhou.
    pub fast: Times,
}

pub static METER: Meter = Meter::new();

impl Meter {
    const fn new() -> Self {
        Self {
            captured: Stage::new(),
            converted: Stage::new(),
            encoded: Stage::new(),
            busy: Times::new(),
            refused: Times::new(),
            fast: Times::new(),
        }
    }

    /// Vai na lista do getStats(), com um tipo que o WebRTC não usa.
    pub fn to_json(&self) -> Value {
        let read = |counter: &AtomicU64| counter.load(Relaxed);
        json!({
            "id": "salinha-motor",
            "type": "salinha-motor",
            "captured": read(&self.captured.frames),
            "captureUs": read(&self.captured.micros),
            "converted": read(&self.converted.frames),
            "convertUs": read(&self.converted.micros),
            "encoded": read(&self.encoded.frames),
            "encodeUs": read(&self.encoded.micros),
            "busy": read(&self.busy.0),
            "refused": read(&self.refused.0),
            "fast": read(&self.fast.0),
        })
    }
}

/// Mais do que os quadros que cabem no encoder ao mesmo tempo (frame.rs).
const RUNNING: usize = 16;

/// Quando cada quadro entrou no encoder. Quem entrega e quem recebe são threads diferentes.
#[derive(Default)]
pub struct Stopwatch([Entry; RUNNING]);

#[derive(Default)]
struct Entry {
    /// O número do quadro + 1; 0 = vazio.
    id: AtomicU64,
    since: AtomicU64,
}

impl Stopwatch {
    fn entry(&self, id: u64) -> &Entry {
        &self.0[id as usize % RUNNING]
    }

    pub fn start(&self, id: u64, at: Duration) {
        use std::sync::atomic::Ordering::Release;
        let entry = self.entry(id);
        entry.since.store(at.as_micros() as u64, Relaxed);
        entry.id.store(id + 1, Release);
    }

    /// `None` = este quadro não estava sendo medido.
    fn stop(&self, id: u64, at: Duration) -> Option<Duration> {
        use std::sync::atomic::Ordering::Acquire;
        let entry = self.entry(id);
        entry.id.compare_exchange(id + 1, 0, Acquire, Relaxed).ok()?;
        Some(at.saturating_sub(Duration::from_micros(entry.since.load(Relaxed))))
    }
}

/// O mesmo destino, contando o tempo dos quadros que o cronômetro viu entrar.
pub fn timed(sink: Sink, watch: Arc<Stopwatch>) -> Sink {
    Arc::new(move |encoded: Encoded| {
        if let Some(spent) = watch.stop(encoded.id, now()) {
            if encoded.data.is_empty() {
                METER.refused.add();
            } else {
                METER.encoded.add(spent);
            }
        }
        sink(encoded);
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn ms(value: u64) -> Duration {
        Duration::from_millis(value)
    }

    #[test]
    fn soma_quadros_e_tempo_por_etapa() {
        let meter = Meter::new();
        meter.captured.add(ms(3));
        meter.captured.add(ms(5));
        meter.converted.add(Duration::from_micros(400));
        meter.busy.add();
        let json = meter.to_json();
        assert_eq!((&json["captured"], &json["captureUs"]), (&json!(2), &json!(8000)));
        assert_eq!((&json["converted"], &json["convertUs"]), (&json!(1), &json!(400)));
        assert_eq!((&json["busy"], &json["refused"], &json["encoded"]), (&json!(1), &json!(0), &json!(0)));
        assert_eq!(json["type"], "salinha-motor");
    }

    #[test]
    fn cada_quadro_tem_o_proprio_tempo_mesmo_fora_de_ordem() {
        let watch = Stopwatch::default();
        watch.start(0, ms(100));
        watch.start(1, ms(116));
        assert_eq!(watch.stop(1, ms(120)), Some(ms(4)));
        assert_eq!(watch.stop(0, ms(125)), Some(ms(25)));
        assert_eq!(watch.stop(0, ms(130)), None, "já saiu");
        assert_eq!(watch.stop(7, ms(130)), None, "a camada pequena não é medida");
    }

    #[test]
    fn quadro_que_nunca_saiu_da_o_lugar_a_outro() {
        let watch = Stopwatch::default();
        watch.start(2, ms(10));
        watch.start(2 + RUNNING as u64, ms(300));
        assert_eq!(watch.stop(2, ms(301)), None);
        assert_eq!(watch.stop(2 + RUNNING as u64, ms(302)), Some(ms(2)));
    }
}
