//! Uma live no Windows: acha a fonte, abre a placa, entra na sala como o
//! participante "tela" (`<userId>:screen`), publica e obedece aos comandos até acabar.

use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::Duration;

use livekit::DisconnectReason;
use livekit::options::{AudioEncoding, BackupCodec, TrackPublishOptions, VideoCodec, VideoEncoding};
use livekit::prelude::*;
use livekit::webrtc::prelude::{RtcAudioSource, RtcVideoSource, VideoResolution};
use livekit::webrtc::rtp_parameters::DegradationPreference;
use livekit::webrtc::rtp_sender::VideoEncoderBackend;
use livekit::webrtc::video_source::native::NativeVideoSource;
use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver};

use super::audio::{AudioCapture, Sound};
use super::encoder::{bridge, Codec, Engine};
use super::pipeline::{CaptureEvent, Controls, Pipeline};
use super::software;
use super::target::Target;
use crate::layers::low_layer;
use crate::protocol::{CodecChoice, Command, EncoderChoice, ErrorCode, Event, Quality, Source};
use crate::size::fit;
use crate::stats;

const STATS_EVERY: Duration = Duration::from_secs(2);
/// A captura entrega um quadro assim que começa, mesmo com a tela parada.
const FIRST_FRAME: Duration = Duration::from_secs(8);
/// Som da tela: música e efeitos em estéreo, sem cortar os silêncios.
const AUDIO_BITRATE: u64 = 128_000;

#[derive(Debug)]
pub struct Start {
    url: String,
    token: String,
    quality: Quality,
    encoder: EncoderChoice,
    codec: CodecChoice,
    audio: bool,
    simulcast: bool,
    source: Source,
    border: bool,
    preview: bool,
    app_pid: Option<u32>,
}

impl Start {
    pub fn from_command(command: Command) -> Result<Self, String> {
        let Command::Start {
            url, token, quality, encoder, audio, simulcast, source, codec, border, preview, app_pid,
        } = command
        else {
            return Err("esperava start".into());
        };
        let source = source.ok_or("start sem a fonte (source)")?;
        Ok(Self { url, token, quality, encoder, codec, audio, simulcast, source, border, preview, app_pid })
    }

    /// O som de uma janela é o do programa dela; o da tela, o de tudo menos a
    /// Salinha. Sem saber quem é a Salinha, a tela vai sem som (daria eco).
    fn sound(&self, target: Target) -> Option<Sound> {
        if !self.audio {
            return None;
        }
        match target {
            Target::Window(_) => target.process().map(Sound::Only),
            Target::Monitor(_) => self.app_pid.map(Sound::AllBut),
        }
    }
}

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
        }
    }
}

/// O maior tamanho e a maior banda do codec reserva: quem não abre o principal
/// costuma ser navegador antigo ou celular.
const BACKUP_SIZE: (u32, u32) = (1920, 1080);
const BACKUP_BITRATE: u64 = 8_000_000;

/// O vídeo que vai para a sala.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Plan {
    codec: Option<Codec>,
    quality: Quality,
    size: (u32, u32),
    /// A placa também faz H.264, para o codec reserva.
    h264: bool,
}

fn sdk_codec(codec: Option<Codec>) -> VideoCodec {
    match codec {
        Some(Codec::Av1) => VideoCodec::AV1,
        Some(Codec::H265) => VideoCodec::H265,
        Some(Codec::H264) => VideoCodec::H264,
        None => software::CODEC,
    }
}

/// O degrau pedido, até onde o encoder desta live acompanha.
fn allowed(quality: Quality, codec: Option<Codec>) -> Quality {
    match codec {
        Some(_) => quality,
        None => software::limit(quality, software::cores()),
    }
}

/// O limite do WebRTC; quem dá o ritmo é a captura (pace.rs).
fn encoding(quality: &Quality) -> VideoEncoding {
    VideoEncoding { max_bitrate: quality.max_bitrate, max_framerate: f64::from(quality.fps) }
}

fn backend(hardware: bool) -> VideoEncoderBackend {
    if hardware {
        VideoEncoderBackend::Hardware
    } else {
        VideoEncoderBackend::Software
    }
}

fn backup_encoding(quality: &Quality) -> VideoEncoding {
    encoding(&Quality { max_bitrate: quality.max_bitrate.min(BACKUP_BITRATE), ..*quality })
}

/// O H.264 de quem não decodifica o principal; só é codificado se alguém precisar.
fn backup(plan: &Plan) -> Option<BackupCodec> {
    matches!(plan.codec, Some(Codec::Av1 | Codec::H265)).then(|| BackupCodec {
        codec: VideoCodec::H264,
        encoding: backup_encoding(&plan.quality),
        max_width: BACKUP_SIZE.0,
        max_height: BACKUP_SIZE.1,
        video_encoder: backend(plan.h264),
    })
}

fn video_options(start: &Start, plan: &Plan) -> TrackPublishOptions {
    // VP9 vai numa camada só: duas dobrariam o trabalho do processador.
    let layer = low_layer(plan.size, start.simulcast && plan.codec.is_some());
    TrackPublishOptions {
        source: TrackSource::Screenshare,
        video_codec: sdk_codec(plan.codec),
        video_encoder: backend(plan.codec.is_some()),
        backup: backup(plan),
        video_encoding: Some(encoding(&plan.quality)),
        simulcast: layer.is_some(),
        simulcast_layers: layer.map(|layer| vec![layer]),
        // Texto legível: com pouca banda solta quadros, não resolução (ADR 0020).
        degradation_preference: Some(DegradationPreference::MaintainResolution),
        ..Default::default()
    }
}

fn audio_options() -> TrackPublishOptions {
    TrackPublishOptions {
        source: TrackSource::ScreenshareAudio,
        audio_encoding: Some(AudioEncoding { max_bitrate: AUDIO_BITRATE }),
        dtx: false,
        red: false,
        ..Default::default()
    }
}

/// O que está no ar. A ordem dos campos é a de encerrar: a captura primeiro.
struct Live {
    pipeline: Pipeline,
    controls: Arc<Controls>,
    codec: Option<Codec>,
    video: LocalVideoTrack,
    _audio: Option<AudioCapture>,
    room: Room,
    room_events: UnboundedReceiver<RoomEvent>,
    capture_events: UnboundedReceiver<CaptureEvent>,
}

async fn connect(start: &Start) -> Result<(Room, UnboundedReceiver<RoomEvent>), Failure> {
    let mut options = RoomOptions::default();
    // Não assina ninguém (o token nem deixa); o SFU pausa camadas sem espectador.
    options.auto_subscribe = false;
    options.dynacast = true;
    Room::connect(&start.url, &start.token, options).await.map_err(|e| Failure::new(ErrorCode::ConnectFailed, e))
}

async fn publish_video(room: &Room, start: &Start, plan: &Plan) -> Result<(LocalVideoTrack, NativeVideoSource), Failure> {
    let resolution = VideoResolution { width: plan.size.0, height: plan.size.1 };
    // O modo de tela do WebRTC deixa os encoders do processador quase duas vezes mais
    // lentos e descarta quadros; os da placa não mudam com ele.
    let screencast = plan.codec.is_some();
    let source = NativeVideoSource::new(resolution, screencast);
    let track = LocalVideoTrack::create_video_track("screen", RtcVideoSource::Native(source.clone()));
    room.local_participant()
        .publish_track(LocalTrack::Video(track.clone()), video_options(start, plan))
        .await
        .map_err(|e| Failure::new(ErrorCode::PublishFailed, e))?;
    Ok((track, source))
}

/// Sem som a live segue: quem assiste ainda vê a tela.
async fn publish_audio(room: &Room, sound: Option<Sound>) -> Option<AudioCapture> {
    let audio = match AudioCapture::start(sound?).await {
        Ok(audio) => audio,
        Err(error) => {
            eprintln!("som: {error}");
            return None;
        }
    };
    let track = LocalAudioTrack::create_audio_track("screen_audio", RtcAudioSource::Native(audio.source.clone()));
    match room.local_participant().publish_track(LocalTrack::Audio(track), audio_options()).await {
        Ok(_) => Some(audio),
        Err(error) => {
            eprintln!("som: {error}");
            None
        }
    }
}

/// Abrir a placa e testar o encoder trava a thread por uns 200 ms.
async fn blocking<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, Failure> {
    tokio::task::spawn_blocking(work).await.map_err(|e| Failure::new(ErrorCode::CaptureFailed, e))
}

async fn go_live(start: &Start, emit: &Emit) -> Result<Live, Failure> {
    let capture_failed = |e: String| Failure::new(ErrorCode::CaptureFailed, e);
    let target = Target::find(&start.source).map_err(capture_failed)?;
    let (encoder, codec) = (start.encoder, start.codec);
    let monitor = Handle(target);
    let engine = blocking(move || Engine::choose(Some(monitor.target().monitor()), encoder, codec))
        .await?
        .map_err(capture_failed)?;
    let engine = Arc::new(engine);
    // Antes da primeira conexão: é aí que o WebRTC lista os encoders.
    bridge::install(engine.clone());

    let controls = Controls::new(start.quality, start.preview);
    let (events, capture_events) = unbounded_channel();
    let pipeline = Pipeline::start(engine.gpu.clone(), target, start.border, controls.clone(), events, emit.clone())
        .map_err(capture_failed)?;
    let size = fit(pipeline.size, (start.quality.width, start.quality.height));

    let quality = start.quality;
    let h264 = engine.encodes(Codec::H264);
    let working = blocking(move || engine.working_codec(codec, size, &quality));
    let (connected, codec) = tokio::join!(connect(start), working);
    let (room, room_events) = connected?;
    let codec = codec?;
    let quality = allowed(start.quality, codec);
    controls.set_quality(quality);
    let plan = Plan { codec, quality, size: fit(pipeline.size, (quality.width, quality.height)), h264 };

    let (video, source) = publish_video(&room, start, &plan).await?;
    *controls.sink.lock().unwrap_or_else(|e| e.into_inner()) = Some(source);
    let audio = publish_audio(&room, start.sound(target)).await;
    emit(Event::Published { codec: plan.codec.map_or(software::CODEC_NAME, Codec::name).into(), audio: audio.is_some() });
    Ok(Live { pipeline, controls, codec, video, _audio: audio, room, room_events, capture_events })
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
        let quality = allowed(quality, self.codec);
        self.controls.set_quality(quality);
        let limits = self.video.set_video_encoding(encoding(&quality));
        if let Err(error) = limits.and_then(|()| self.video.set_backup_encoding(backup_encoding(&quality))) {
            // O próximo envio (reconexão) já nasce com eles.
            eprintln!("banda da live: {error}");
        }
    }

    async fn send_stats(&self, emit: &Emit) {
        if let Ok(raw) = self.video.get_stats().await {
            emit(Event::Stats { stats: stats::to_json(&raw) });
        }
    }

    async fn run(&mut self, commands: &mut UnboundedReceiver<Command>, emit: &Emit) -> &'static str {
        let mut ticker = tokio::time::interval(STATS_EVERY);
        let first_frame = tokio::time::sleep(FIRST_FRAME);
        tokio::pin!(first_frame);
        let mut waiting = true;
        loop {
            let end = tokio::select! {
                _ = ticker.tick() => { self.send_stats(emit).await; None }
                command = commands.recv() => self.command(command),
                event = self.capture_events.recv() => on_capture(event, &mut waiting, emit),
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

    async fn close(self) {
        drop(self.pipeline);
        *self.controls.sink.lock().unwrap_or_else(|e| e.into_inner()) = None;
        // Sala fora do ar não segura o fim da live.
        let _ = tokio::time::timeout(Duration::from_secs(2), self.room.close()).await;
    }
}

fn on_capture(event: Option<CaptureEvent>, waiting: &mut bool, emit: &Emit) -> Option<&'static str> {
    match event {
        Some(CaptureEvent::Started { width, height }) => {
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
        Some(CaptureEvent::Closed) | None => Some("capture_ended"),
    }
}

fn on_room(event: Option<RoomEvent>) -> Option<&'static str> {
    match event {
        // Quem modera tirou a live da sala: o app não deve voltar sozinho.
        Some(RoomEvent::Disconnected { reason: DisconnectReason::ParticipantRemoved }) => Some("removed"),
        Some(RoomEvent::Disconnected { .. }) | None => Some("disconnected"),
        Some(_) => None,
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
    let live = tokio::select! {
        live = go_live(&start, &emit) => live,
        () = stopped(&mut commands, &mut later) => return "stopped",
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
    live.close().await;
    reason
}

#[cfg(test)]
mod tests {
    use super::*;

    fn start(source: Source, app_pid: Option<u32>) -> Start {
        Start {
            url: String::new(),
            token: String::new(),
            quality: QUALITY,
            encoder: EncoderChoice::Auto,
            codec: CodecChoice::Auto,
            audio: true,
            simulcast: false,
            source,
            border: false,
            preview: false,
            app_pid,
        }
    }

    const QUALITY: Quality = Quality { width: 3840, height: 2160, fps: 60, max_bitrate: 25_000_000 };
    const PLAN: Plan = Plan { codec: None, quality: QUALITY, size: (3840, 2160), h264: true };
    const SCREEN: Source = Source::Screen { index: 0, bounds: None };

    #[test]
    fn tela_so_tem_som_se_souber_tirar_a_salinha() {
        let monitor = Target::Monitor(Default::default());
        assert_eq!(start(SCREEN, Some(42)).sound(monitor), Some(Sound::AllBut(42)));
        assert_eq!(start(SCREEN, None).sound(monitor), None);
        let mute = Start { audio: false, ..start(SCREEN, Some(42)) };
        assert_eq!(mute.sound(monitor), None);
    }

    #[test]
    fn publica_na_placa_ou_no_processador() {
        let hardware = video_options(&start(SCREEN, None), &Plan { codec: Some(Codec::H265), ..PLAN });
        assert_eq!((hardware.video_codec, hardware.video_encoder), (VideoCodec::H265, VideoEncoderBackend::Hardware));
        let software = video_options(&start(SCREEN, None), &PLAN);
        assert_eq!((software.video_codec, software.video_encoder), (VideoCodec::VP9, VideoEncoderBackend::Software));
    }

    #[test]
    fn reserva_em_h264_so_para_codec_que_nem_todos_abrem() {
        let backup = backup(&Plan { codec: Some(Codec::Av1), ..PLAN }).unwrap();
        assert_eq!((backup.codec, backup.video_encoder), (VideoCodec::H264, VideoEncoderBackend::Hardware));
        assert_eq!((backup.max_height, backup.encoding.max_bitrate), (1080, 8_000_000));
        assert!(super::backup(&Plan { codec: Some(Codec::H264), ..PLAN }).is_none());
        assert!(super::backup(&PLAN).is_none());
    }

    #[test]
    fn remocao_pela_moderacao_tem_motivo_proprio() {
        let removed = RoomEvent::Disconnected { reason: DisconnectReason::ParticipantRemoved };
        assert_eq!(on_room(Some(removed)), Some("removed"));
        let lost = RoomEvent::Disconnected { reason: DisconnectReason::UnknownReason };
        assert_eq!(on_room(Some(lost)), Some("disconnected"));
    }

    #[test]
    fn start_sem_fonte_e_recusado() {
        assert!(Start::from_command(Command::Stop).is_err());
    }
}
