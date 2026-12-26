//! O som da live: o do programa da janela, ou o de tudo menos a Salinha (senão
//! a chamada voltaria para quem está nela). É a captura por processo do Windows
//! (10 2004 em diante), a mesma do concord-audio.

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use livekit::webrtc::audio_frame::AudioFrame;
use livekit::webrtc::audio_source::native::NativeAudioSource;
use livekit::webrtc::prelude::AudioSourceOptions;
use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver, UnboundedSender};
use tokio::sync::oneshot::Sender;
use wasapi::{AudioClient, Direction, SampleType, StreamMode, WaveFormat};

pub const SAMPLE_RATE: u32 = 48_000;
pub const CHANNELS: u32 = 2;
/// 10 ms estéreo, o tamanho que o WebRTC pede.
const BLOCK: usize = (SAMPLE_RATE / 100 * CHANNELS) as usize;
/// Som acumulado no máximo antes de descartar o velho (o vídeo não espera).
const MAX_BLOCKS: usize = 10;
/// Em quantos blocos (meio segundo) se vê o que sobra na fila.
const WINDOW: usize = 50;
const RETRY_EVERY: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Sound {
    Only(u32),
    AllBut(u32),
}

pub struct AudioCapture {
    pub source: NativeAudioSource,
    stop: Arc<AtomicBool>,
}

impl Drop for AudioCapture {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

impl AudioCapture {
    /// Falhou (Windows antigo, sem placa de som)? A live segue sem som.
    pub async fn start(sound: Sound) -> Result<Self, String> {
        // O WebRTC pede 20 ms de folga para não dar estalo; com 0 perderia o silêncio.
        let source = NativeAudioSource::new(AudioSourceOptions::default(), SAMPLE_RATE, CHANNELS, 20);
        let stop = Arc::new(AtomicBool::new(false));
        let (ready_tx, ready) = tokio::sync::oneshot::channel();
        let (blocks_tx, blocks) = unbounded_channel();
        {
            let stop = stop.clone();
            std::thread::Builder::new()
                .name("som".into())
                .spawn(move || {
                    super::thread::raise_priority();
                    listen(sound, &stop, &blocks_tx, ready_tx);
                })
                .map_err(|e| e.to_string())?;
        }
        ready.await.map_err(|_| "a captura de som não começou")??;
        tokio::spawn(feed(source.clone(), blocks));
        Ok(Self { source, stop })
    }
}

/// `ready` diz se há som. Depois disso, o que parar no meio (serviço de som do Windows
/// reiniciado) é aberto de novo.
fn listen(sound: Sound, stop: &AtomicBool, blocks: &UnboundedSender<Vec<i16>>, ready: Sender<Result<(), String>>) {
    let mut ready = Some(ready);
    while !stop.load(Ordering::Relaxed) {
        let started = || {
            if let Some(ready) = ready.take() {
                let _ = ready.send(Ok(()));
            }
        };
        let Err(error) = capture(sound, stop, blocks, started) else { return };
        if let Some(ready) = ready.take() {
            let _ = ready.send(Err(error));
            return;
        }
        note!("som parou: {error}");
        std::thread::sleep(RETRY_EVERY);
    }
}

/// O atraso que um engasgo do PC deixa na fila. O WebRTC cobre com silêncio o som que não
/// chegou, e o atrasado vem depois: entra e sai um bloco a cada 10 ms, e a fila nunca mais
/// se esvazia. Os que esperaram o tempo todo são só atraso.
#[derive(Debug)]
struct Backlog {
    /// O menor tamanho da fila desde a última conta, e quantos blocos passaram.
    least: usize,
    seen: usize,
}

impl Default for Backlog {
    fn default() -> Self {
        Self { least: usize::MAX, seen: 0 }
    }
}

impl Backlog {
    /// Com `waiting` blocos na fila, quantos descartar.
    fn excess(&mut self, waiting: usize) -> usize {
        let burst = waiting.saturating_sub(MAX_BLOCKS);
        self.least = self.least.min(waiting - burst);
        self.seen += 1;
        if self.seen < WINDOW {
            return burst;
        }
        burst + std::mem::take(self).least
    }
}

/// Entrega os blocos ao WebRTC no ritmo dele, sem deixar acumular atraso.
async fn feed(source: NativeAudioSource, mut blocks: UnboundedReceiver<Vec<i16>>) {
    let mut backlog = Backlog::default();
    while let Some(mut block) = blocks.recv().await {
        for _ in 0..backlog.excess(blocks.len()) {
            match blocks.try_recv() {
                Ok(newer) => block = newer,
                Err(_) => break,
            }
        }
        let frame = AudioFrame {
            data: block.into(),
            sample_rate: SAMPLE_RATE,
            num_channels: CHANNELS,
            samples_per_channel: SAMPLE_RATE / 100,
        };
        if source.capture_frame(&frame).await.is_err() {
            return;
        }
    }
}

fn step<T, E: std::fmt::Display>(name: &str, result: Result<T, E>) -> Result<T, String> {
    result.map_err(|error| format!("{name}: {error}"))
}

fn capture(
    sound: Sound,
    stop: &AtomicBool,
    blocks: &UnboundedSender<Vec<i16>>,
    started: impl FnOnce(),
) -> Result<(), String> {
    step("COM", wasapi::initialize_mta().ok())?;
    let (pid, include) = match sound {
        Sound::Only(pid) => (pid, true),
        Sound::AllBut(pid) => (pid, false),
    };
    let mut client = step("som do processo", AudioClient::new_application_loopback_client(pid, include))?;
    let format = WaveFormat::new(16, 16, &SampleType::Int, SAMPLE_RATE as usize, CHANNELS as usize, None);
    let mode = StreamMode::EventsShared { autoconvert: true, buffer_duration_hns: 0 };
    step("formato", client.initialize_client(&format, &Direction::Capture, &mode))?;
    let event = step("evento", client.set_get_eventhandle())?;
    let reader = step("leitura", client.get_audiocaptureclient())?;
    step("início", client.start_stream())?;
    started();

    let mut bytes: VecDeque<u8> = VecDeque::new();
    while !stop.load(Ordering::Relaxed) {
        // Sem som nenhum tocando o evento não dispara: o tempo só mantém o laço vivo.
        let _ = event.wait_for_event(200);
        while step("pacote", reader.get_next_packet_size())?.unwrap_or(0) > 0 {
            step("leitura", reader.read_from_device_to_deque(&mut bytes))?;
        }
        while let Some(block) = take_block(&mut bytes) {
            if blocks.send(block).is_err() {
                return Ok(());
            }
        }
    }
    let _ = client.stop_stream();
    Ok(())
}

fn take_block(bytes: &mut VecDeque<u8>) -> Option<Vec<i16>> {
    if bytes.len() < BLOCK * 2 {
        return None;
    }
    let raw: Vec<u8> = bytes.drain(..BLOCK * 2).collect();
    Some(raw.as_chunks::<2>().0.iter().map(|&pair| i16::from_le_bytes(pair)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Blocos de atraso 2 s depois de o som parar por `stall` blocos e chegar todo de uma
    /// vez. O SDK toca um a cada 10 ms, silêncio se não houver, e segura até quatro.
    fn delay_after(stall: usize) -> usize {
        const HELD: usize = 4;
        let (mut backlog, mut waiting, mut held) = (Backlog::default(), 0_usize, 0_usize);
        for tick in 0..300 {
            waiting += match tick {
                t if (100..100 + stall).contains(&t) => 0,
                t if t == 100 + stall => stall + 1,
                _ => 1,
            };
            while waiting > 0 && held < HELD {
                waiting -= 1;
                waiting -= backlog.excess(waiting);
                held += 1;
            }
            held = held.saturating_sub(1);
        }
        waiting + held
    }

    /// Regressão: o silêncio que cobriu o engasgo não era descontado, e o som seguia
    /// atrasado até o fim da live, somando a cada engasgo.
    #[test]
    fn um_engasgo_nao_deixa_o_som_atrasado() {
        assert_eq!(delay_after(0), 0);
        for stall in [3, 6, 10, 20, 80] {
            assert!(delay_after(stall) <= 4, "{stall}: {}", delay_after(stall));
        }
    }

    /// Um som que chega em pacotes de vários blocos não é atraso.
    #[test]
    fn pacote_grande_passa_inteiro() {
        let mut backlog = Backlog::default();
        assert!((0..300).all(|i| backlog.excess(3 - i % 4) == 0));
    }

    #[test]
    fn corta_em_blocos_de_10_ms_e_guarda_a_sobra() {
        let mut bytes: VecDeque<u8> = std::iter::repeat_n([1u8, 0u8], BLOCK + 3).flatten().collect();
        assert_eq!(take_block(&mut bytes), Some(vec![1i16; BLOCK]));
        assert_eq!(take_block(&mut bytes), None);
        assert_eq!(bytes.len(), 6);
    }
}
