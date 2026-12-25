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

/// Entrega os blocos ao WebRTC no ritmo dele, sem deixar acumular atraso.
async fn feed(source: NativeAudioSource, mut blocks: UnboundedReceiver<Vec<i16>>) {
    while let Some(mut block) = blocks.recv().await {
        while blocks.len() > MAX_BLOCKS {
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

    #[test]
    fn corta_em_blocos_de_10_ms_e_guarda_a_sobra() {
        let mut bytes: VecDeque<u8> = std::iter::repeat_n([1u8, 0u8], BLOCK + 3).flatten().collect();
        assert_eq!(take_block(&mut bytes), Some(vec![1i16; BLOCK]));
        assert_eq!(take_block(&mut bytes), None);
        assert_eq!(bytes.len(), 6);
    }
}
