//! Uma live no Windows: acha a fonte, abre a placa, entra na sala como o
//! participante "tela" (`<userId>:screen`), publica e obedece aos comandos até acabar.

use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::{Duration, Instant};

use livekit::prelude::*;
use livekit::webrtc::prelude::{RtcAudioSource, RtcVideoSource, VideoResolution};
use livekit::webrtc::video_source::native::NativeVideoSource;
use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver};
use tokio::sync::watch;

use super::audio::{AudioCapture, Sound};
use super::controls::{CaptureEvent, Controls};
use super::encoder::{bridge, Codec, Engine, Wanted, Working};
use super::freeze;
use super::meter::METER;
use super::pipeline::Pipeline;
use super::plan::{
    allowed, audio_options, backup_encoding, encoding, largest, low_layer, video_options, Plan, BACKUP_SIZE, LOW_SIZE,
};
use super::room::{connect, on_room, say_goodbye, wait_and_leave, Entered, OnAir};
use super::software;
use super::start::Start;
use super::target::Target;
use crate::protocol::{Command, ErrorCode, Event, Quality};
use crate::size::{video, within};
use crate::stats;

const STATS_EVERY: Duration = Duration::from_secs(2);
/// A captura entrega um quadro assim que começa, mesmo com a tela parada.
const FIRST_FRAME: Duration = Duration::from_secs(8);

pub type Emit = Arc<dyn Fn(Event) + Send + Sync>;

struct Failure {
    code: ErrorCode,
    message: String,
}

impl Failure {
    fn new(code: ErrorCode, message: impl ToString) -> Self {
        Self { code, message: message.to_string() }
    }

    fn reason(&self) -> &'static str {
        match self.code {
            ErrorCode::ConnectFailed | ErrorCode::PublishFailed | ErrorCode::BadCommand => "publish_failed",
            ErrorCode::CaptureDenied => "capture_denied",
            ErrorCode::CaptureFailed => "capture_failed",
            ErrorCode::EncoderFailed => "encoder_failed",
        }
    }
}

/// O que está no ar. A ordem dos campos é a de encerrar: a captura primeiro.
struct Live {
    pipeline: Pipeline,
    controls: Arc<Controls>,
    engine: Arc<Engine>,
    works: Working,
    video: LocalVideoTrack,
    _audio: Option<AudioCapture>,
    on_air: OnAir,
    room: Arc<Room>,
    room_events: UnboundedReceiver<RoomEvent>,
    capture_events: UnboundedReceiver<CaptureEvent>,
}

async fn publish_video(room: &Room, plan: &Plan) -> Result<(LocalVideoTrack, NativeVideoSource), Failure> {
    let resolution = VideoResolution { width: plan.size.0, height: plan.size.1 };
    // O modo de tela do WebRTC deixa os encoders do processador quase duas vezes mais
    // lentos e descarta quadros; os da placa não mudam com ele.
    let screencast = plan.works.codec.is_some();
    let source = NativeVideoSource::new(resolution, screencast);
    let track = LocalVideoTrack::create_video_track("screen", RtcVideoSource::Native(source.clone()));
    if plan.works.low {
        track.set_lower_layers_max_size(LOW_SIZE).map_err(|e| Failure::new(ErrorCode::PublishFailed, e))?;
    }
    room.local_participant()
        .publish_track(LocalTrack::Video(track.clone()), video_options(plan))
        .await
        .map_err(|e| Failure::new(ErrorCode::PublishFailed, e))?;
    Ok((track, source))
}

/// Sem som a live segue: quem assiste ainda vê a tela.
async fn publish_audio(room: &Room, sound: Option<Sound>) -> Option<AudioCapture> {
    let audio = match AudioCapture::start(sound?).await {
        Ok(audio) => audio,
        Err(error) => {
            note!("som: {error}");
            return None;
        }
    };
    let track = LocalAudioTrack::create_audio_track("screen_audio", RtcAudioSource::Native(audio.source.clone()));
    match room.local_participant().publish_track(LocalTrack::Audio(track), audio_options()).await {
        Ok(_) => Some(audio),
        Err(error) => {
            note!("som: {error}");
            None
        }
    }
}

/// Abrir a placa e testar o encoder trava a thread por uns 200 ms.
async fn blocking<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, Failure> {
    tokio::task::spawn_blocking(work).await.map_err(|e| Failure::new(ErrorCode::CaptureFailed, e))
}

async fn go_live(start: &Start, emit: &Emit, entered: watch::Sender<Entered>) -> Result<Live, Failure> {
    let capture_failed = |e: String| Failure::new(ErrorCode::CaptureFailed, e);
    let target = Target::find(&start.source).map_err(capture_failed)?;
    let (encoder, codec) = (start.encoder, start.codec);
    let monitor = Handle(target);
    let engine = blocking(move || Engine::choose(Some(monitor.target().monitor()), encoder, codec))
        .await?
        .map_err(capture_failed)?;
    let engine = Arc::new(engine);
    let controls = Controls::new(start.quality, start.preview);
    let (events, capture_events) = unbounded_channel();
    // Antes da primeira conexão: é aí que o WebRTC lista os encoders.
    let (broken, last_resort, lost) = (events.clone(), emit.clone(), events.clone());
    let end = move |message| {
        freeze::end_anyway(last_resort.clone(), "encoder_failed");
        let _ = broken.send(CaptureEvent::Broken(message));
    };
    bridge::install(engine.clone(), end, move || {
        let _ = lost.send(CaptureEvent::BackupLost);
    });
    freeze::watch(bridge::broken);
    let pipeline = Pipeline::start(engine.gpu.clone(), target, start.border, controls.clone(), events, emit.clone())
        .map_err(capture_failed)?;
    let source = pipeline.size;
    let (asked, simulcast) = (start.quality, start.simulcast);

    let wanted = move |quality: Quality| {
        let size = video(source, (quality.width, quality.height));
        let low = low_layer(size, simulcast).map(|layer| (layer.width, layer.height));
        Wanted { choice: codec, size, quality, low, backup: within(size, BACKUP_SIZE) }
    };
    let (connected, works) = tokio::join!(connect(&start.url, &start.token, entered), blocking({
        let engine = engine.clone();
        move || engine.rehearse(asked, wanted)
    }));
    let (room, room_events) = connected.map_err(|e| Failure::new(ErrorCode::ConnectFailed, e))?;
    let works = works?;
    bridge::limit_to(&works);
    let quality = allowed(start.quality, &works);
    controls.set_quality(quality);
    engine.set_fps(quality.fps);
    let plan = Plan { works, quality, size: video(source, (quality.width, quality.height)) };

    let (video, source) = publish_video(&room, &plan).await?;
    controls.set_sink(Some(source));
    let audio = publish_audio(&room, start.sound(target)).await;
    let codec = works.codec.map_or(software::CODEC_NAME, Codec::name).into();
    let gpu = works.codec.map(|_| engine.gpu.adapter.name.clone());
    let refused = engine.refused();
    emit(Event::Published { codec, audio: audio.is_some(), max: Some(largest(&works)), gpu, refused });
    Ok(Live { pipeline, controls, engine, works, video, on_air: OnAir::new(1 + usize::from(audio.is_some())), _audio: audio, room, room_events, capture_events })
}

/// O alvo atravessa para a thread que abre a placa.
#[derive(Clone, Copy)]
struct Handle(Target);
unsafe impl Send for Handle {}
impl Handle {
    fn target(self) -> Target {
        self.0
    }
}

impl Live {
    fn command(&mut self, command: Option<Command>) -> Option<&'static str> {
        match command {
            Some(Command::Quality { quality }) => self.set_quality(quality),
            Some(Command::Preview { on }) => self.controls.preview.store(on, Ordering::Relaxed),
            Some(Command::Start { .. }) => {}
            Some(Command::Stop) | None => return Some("stopped"),
        }
        None
    }

    fn set_quality(&self, quality: Quality) {
        let quality = allowed(quality, &self.works);
        self.controls.set_quality(quality);
        self.engine.set_fps(quality.fps);
        let limits = self.video.set_video_encoding(encoding(&quality, self.works.codec.is_some()));
        if let Err(error) = limits.and_then(|()| self.video.set_backup_encoding(backup_encoding(&quality, self.works.backup))) {
            // O próximo envio (reconexão) já nasce com eles.
            note!("banda da live: {error}");
        }
    }

    /// A reserva passou para o processador, que só aguenta uma versão mais leve dela.
    fn lose_backup(&mut self) {
        self.works.backup = false;
        bridge::limit_to(&self.works);
        self.set_quality(self.controls.quality());
    }

    async fn send_stats(&self, emit: &Emit) {
        if let Ok(raw) = self.video.get_stats().await {
            let mut stats = stats::to_json(&raw);
            stats.push(METER.to_json());
            emit(Event::Stats { stats });
        }
    }

    async fn tick(&mut self, emit: &Emit) -> Option<&'static str> {
        self.send_stats(emit).await;
        let published = self.room.local_participant().track_publications().len();
        let lost = self.on_air.lost(published, Instant::now());
        lost.then(|| {
            note!("a sala voltou sem a live");
            "disconnected"
        })
    }

    async fn run(&mut self, commands: &mut UnboundedReceiver<Command>, emit: &Emit) -> &'static str {
        let mut ticker = tokio::time::interval(STATS_EVERY);
        let first_frame = tokio::time::sleep(FIRST_FRAME);
        tokio::pin!(first_frame);
        let mut waiting = true;
        loop {
            let end = tokio::select! {
                _ = ticker.tick() => self.tick(emit).await,
                command = commands.recv() => self.command(command),
                event = self.capture_events.recv() => {
                    if event == Some(CaptureEvent::BackupLost) {
                        self.lose_backup();
                    }
                    on_capture(event, &mut waiting, emit)
                }
                event = self.room_events.recv() => on_room(event),
                () = &mut first_frame, if waiting => {
                    fail(emit, Failure::new(ErrorCode::CaptureFailed, "nenhum quadro da fonte"));
                    Some("capture_failed")
                }
            };
            if let Some(reason) = end {
                return reason;
            }
        }
    }

    async fn close(self, reason: &str) {
        drop(self.pipeline);
        self.controls.set_sink(None);
        if taken_over(reason) {
            std::mem::forget(self.room);
            return;
        }
        say_goodbye(&self.room).await;
    }
}

/// O app segue com a live pelo Chromium? Então este participante não se despede: com a
/// saída dele, quem assiste sairia da live e teria de clicar para assistir de novo. O
/// servidor o tira sozinho, segundos depois de o processo acabar.
fn taken_over(reason: &str) -> bool {
    matches!(reason, "capture_failed" | "encoder_failed")
}

fn on_capture(event: Option<CaptureEvent>, waiting: &mut bool, emit: &Emit) -> Option<&'static str> {
    match event {
        Some(CaptureEvent::Size((width, height))) => {
            *waiting = false;
            emit(Event::Capturing { width, height });
            None
        }
        Some(CaptureEvent::Minimized(minimized)) => {
            // Janela escolhida já minimizada: o primeiro quadro só vem quando ela voltar.
            *waiting = *waiting && !minimized;
            emit(Event::Source { minimized });
            None
        }
        Some(CaptureEvent::Failed(message)) => {
            fail(emit, Failure::new(ErrorCode::CaptureFailed, message));
            Some("capture_failed")
        }
        Some(CaptureEvent::Broken(message)) => {
            fail(emit, Failure::new(ErrorCode::EncoderFailed, message));
            Some("encoder_failed")
        }
        Some(CaptureEvent::BackupLost) => None,
        Some(CaptureEvent::Closed) | None => Some("capture_ended"),
    }
}

fn fail(emit: &Emit, failure: Failure) {
    emit(Event::Error { code: failure.code, message: failure.message });
}

/// Espera um `stop` (ou o app fechar) enquanto a live não começa.
async fn stopped(commands: &mut UnboundedReceiver<Command>, later: &mut Vec<Command>) {
    loop {
        match commands.recv().await {
            Some(Command::Stop) | None => return,
            Some(command) => later.push(command),
        }
    }
}

/// Roda a live até acabar; devolve o motivo (vai no evento `ended`).
pub async fn run(start: Start, mut commands: UnboundedReceiver<Command>, emit: Emit) -> &'static str {
    let mut later = Vec::new();
    let (entering, entered) = watch::channel(None);
    let live = tokio::select! {
        live = go_live(&start, &emit, entering) => live,
        () = stopped(&mut commands, &mut later) => {
            wait_and_leave(entered).await;
            return "stopped";
        }
    };
    let mut live = match live {
        Ok(live) => live,
        Err(failure) => {
            let reason = failure.reason();
            fail(&emit, failure);
            return reason;
        }
    };
    // Troca de degrau que chegou enquanto a live subia.
    for command in later {
        live.command(Some(command));
    }
    let reason = live.run(&mut commands, &emit).await;
    live.close(reason).await;
    reason
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Regressão: só o primeiro tamanho era avisado, e a janela que crescia seguia com a
    /// banda e os degraus da pequena.
    #[test]
    fn cada_tamanho_novo_da_fonte_chega_ao_app() {
        let (sent, seen) = std::sync::mpsc::channel();
        let emit: Emit = Arc::new(move |event| sent.send(event).unwrap());
        for (width, height) in [(1280, 720), (2560, 1440)] {
            assert_eq!(on_capture(Some(CaptureEvent::Size((width, height))), &mut true, &emit), None);
            assert_eq!(seen.recv().unwrap(), Event::Capturing { width, height });
        }
    }

    #[test]
    fn encoder_que_para_encerra_a_live_com_motivo_do_motor() {
        let emit: Emit = Arc::new(|_| {});
        let end = |event| on_capture(Some(event), &mut false, &emit);
        assert_eq!(end(CaptureEvent::Broken("x".into())), Some("encoder_failed"));
        assert_eq!(end(CaptureEvent::Failed("x".into())), Some("capture_failed"));
        assert_eq!(end(CaptureEvent::Closed), Some("capture_ended"));
    }

    #[test]
    fn so_a_live_que_o_chromium_assume_acaba_sem_despedida() {
        assert!(taken_over("encoder_failed") && taken_over("capture_failed"));
        assert!(!taken_over("stopped") && !taken_over("capture_ended") && !taken_over("removed"));
    }
}
