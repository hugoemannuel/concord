//! Conversa com o Electron: um JSON por linha. Comandos chegam pelo stdin,
//! eventos saem pelo stdout (o stderr fica para os logs do libwebrtc).

use serde::{Deserialize, Serialize};

/// Degrau da live: caixa máxima (sem ampliar a fonte), fps e teto de bitrate.
/// Os valores vêm prontos do Electron (screenShareQuality.ts), o helper só aplica.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quality {
    pub width: u32,
    pub height: u32,
    pub fps: u32,
    pub max_bitrate: u64,
}

/// Qual encoder pedir ao libwebrtc. `Auto` = placa se houver (NVENC, depois
/// VAAPI), senão processador; o SDK cai sozinho para o processador se a placa falhar.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EncoderChoice {
    #[default]
    Auto,
    Software,
    Nvenc,
    Vaapi,
    /// Media Foundation (AMD, Intel, Qualcomm; só no Windows).
    Mf,
}

/// O codec pedido. `Auto` = o melhor que a placa codifica (AV1, H.265, H.264).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CodecChoice {
    #[default]
    Auto,
    Av1,
    H265,
    H264,
}

/// Retângulo em pixels físicos (o do monitor escolhido).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Bounds {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// O que transmitir. No Linux quem escolhe é o seletor do sistema (sem `source`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Source {
    Window { hwnd: i64 },
    /// `index`: a ordem do Windows (`EnumDisplayDevices`), se nenhum monitor bater com `bounds`.
    Screen { index: u32, bounds: Option<Bounds> },
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "cmd", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Command {
    /// Abre o seletor do sistema, entra na sala e publica.
    Start {
        url: String,
        token: String,
        quality: Quality,
        #[serde(default)]
        encoder: EncoderChoice,
        /// Som da tela (tudo menos a própria Salinha).
        #[serde(default)]
        audio: bool,
        /// Camada extra de 720p30 por baixo (quem tem internet fraca ou vê pequeno).
        #[serde(default)]
        simulcast: bool,
        #[serde(default)]
        source: Option<Source>,
        #[serde(default)]
        codec: CodecChoice,
        /// A borda amarela do Windows em volta do que está sendo capturado.
        #[serde(default)]
        border: bool,
        /// Mandar a prévia (evento `preview`).
        #[serde(default)]
        preview: bool,
        /// O processo da Salinha: fica fora do som da tela, com os filhos dele.
        #[serde(default)]
        app_pid: Option<u32>,
    },
    /// Troca de degrau ao vivo (escolha da pessoa ou do controlador).
    Quality { quality: Quality },
    /// Liga e desliga a prévia (a janela da Salinha escondida não precisa dela).
    Preview { on: bool },
    Stop,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    BadCommand,
    /// Linux: a pessoa fechou o seletor do sistema (ou o portal não existe).
    #[cfg_attr(windows, allow(dead_code))]
    CaptureDenied,
    /// A janela ou o monitor escolhido não pôde ser capturado.
    CaptureFailed,
    /// O encoder ou a placa parou: este motor não segue.
    #[cfg_attr(not(windows), allow(dead_code))]
    EncoderFailed,
    ConnectFailed,
    PublishFailed,
}

/// Um encoder da máquina, na ordem de preferência.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EncoderInfo {
    pub codec: String,
    /// `nvenc`, `mf` ou `software`.
    pub api: String,
    pub name: String,
    pub hardware: bool,
    pub max_width: u32,
    pub max_height: u32,
    /// A quantos fps ele vai no maior tamanho.
    pub max_fps: u32,
}

/// O maior vídeo de uma live, e a quantos fps ele vai.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Largest {
    pub width: u32,
    pub height: u32,
    pub fps: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "event", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Event {
    /// Primeiro quadro da fonte escolhida (tamanho original).
    Capturing { width: u32, height: u32 },
    /// Vídeo publicado na sala (`audio`: som da tela publicado junto). `max`: até onde vai o
    /// encoder que abriu, que pode ser menos do que as `capabilities` dizem (só no Windows).
    Published {
        codec: String,
        audio: bool,
        #[serde(skip_serializing_if = "Option::is_none")]
        max: Option<Largest>,
        /// A placa que codifica (ausente no codificador do processador e no Linux).
        #[serde(skip_serializing_if = "Option::is_none")]
        gpu: Option<String>,
        /// Os encoders tentados antes deste, e por que não serviram.
        #[serde(skip_serializing_if = "Vec::is_empty")]
        refused: Vec<String>,
    },
    /// getStats() do envio, com os nomes do WebRTC (o controlador e o painel leem igual).
    Stats { stats: Vec<serde_json::Value> },
    /// Prévia da própria live: JPEG em base64.
    Preview { jpeg: String, width: u32, height: u32 },
    /// A janela transmitida foi minimizada (a imagem para) ou voltou.
    Source { minimized: bool },
    /// O que este computador captura e codifica (`concord-live capacidades`).
    Capabilities { supported: bool, encoders: Vec<EncoderInfo> },
    Error { code: ErrorCode, message: String },
    /// A live acabou (fonte fechada, sala caiu ou `stop`); o processo sai em seguida.
    Ended { reason: String },
}

pub const MAX_FPS: u32 = 60;
const MIN_SIDE: u32 = 2;

fn valid(quality: &Quality) -> bool {
    (1..=MAX_FPS).contains(&quality.fps)
        && quality.width >= MIN_SIDE
        && quality.height >= MIN_SIDE
        && quality.max_bitrate > 0
}

fn quality_of(command: &Command) -> Option<&Quality> {
    match command {
        Command::Start { quality, .. } | Command::Quality { quality } => Some(quality),
        Command::Preview { .. } | Command::Stop => None,
    }
}

/// Lê uma linha do stdin; degrau fora do intervalo é recusado (não chega ao encoder).
pub fn parse_command(line: &str) -> Result<Command, String> {
    let command: Command = serde_json::from_str(line.trim()).map_err(|e| e.to_string())?;
    match quality_of(&command) {
        Some(quality) if !valid(quality) => Err(format!("qualidade inválida: {quality:?}")),
        _ => Ok(command),
    }
}

/// Uma linha do stdout (sem a quebra).
pub fn event_line(event: &Event) -> String {
    serde_json::to_string(event).expect("eventos sempre serializam")
}

#[cfg(test)]
mod tests {
    use super::*;

    const START: &str = r#"{"cmd":"start","url":"wss://salinha.example","token":"jwt","quality":{"width":1920,"height":1080,"fps":30,"maxBitrate":4500000}}"#;

    #[test]
    fn start_tem_padroes_de_encoder_e_audio() {
        let command = parse_command(START).unwrap();
        assert_eq!(
            command,
            Command::Start {
                url: "wss://salinha.example".into(),
                token: "jwt".into(),
                quality: Quality { width: 1920, height: 1080, fps: 30, max_bitrate: 4_500_000 },
                encoder: EncoderChoice::Auto,
                audio: false,
                simulcast: false,
                source: None,
                codec: CodecChoice::Auto,
                border: false,
                preview: false,
                app_pid: None,
            }
        );
    }

    #[test]
    fn start_aceita_encoder_e_audio() {
        let line = START.replace("}}", r#"},"encoder":"vaapi","audio":true}"#);
        match parse_command(&line).unwrap() {
            Command::Start { encoder, audio, .. } => {
                assert_eq!(encoder, EncoderChoice::Vaapi);
                assert!(audio);
            }
            other => panic!("esperava start, veio {other:?}"),
        }
    }

    fn source_of(json: &str) -> Option<Source> {
        let line = START.replace("}}", &format!(r#"}},"codec":"h265","appPid":42,"source":{json}}}"#));
        match parse_command(&line).unwrap() {
            Command::Start { source, codec, app_pid, .. } => {
                assert_eq!((codec, app_pid), (CodecChoice::H265, Some(42)));
                source
            }
            other => panic!("esperava start, veio {other:?}"),
        }
    }

    #[test]
    fn start_do_windows_diz_a_fonte() {
        assert_eq!(source_of(r#"{"kind":"window","hwnd":6489990}"#), Some(Source::Window { hwnd: 6489990 }));
        let bounds = Bounds { x: -1920, y: 0, width: 1920, height: 1080 };
        assert_eq!(
            source_of(r#"{"kind":"screen","index":1,"bounds":{"x":-1920,"y":0,"width":1920,"height":1080}}"#),
            Some(Source::Screen { index: 1, bounds: Some(bounds) })
        );
        assert_eq!(source_of(r#"{"kind":"screen","index":0}"#), Some(Source::Screen { index: 0, bounds: None }));
    }

    #[test]
    fn liga_e_desliga_a_previa() {
        assert_eq!(parse_command(r#"{"cmd":"preview","on":true}"#), Ok(Command::Preview { on: true }));
    }

    #[test]
    fn quality_e_stop() {
        let line = r#"{"cmd":"quality","quality":{"width":1280,"height":720,"fps":60,"maxBitrate":4500000}}"#;
        assert!(matches!(parse_command(line), Ok(Command::Quality { quality }) if quality.fps == 60));
        assert_eq!(parse_command(" {\"cmd\":\"stop\"}\r\n"), Ok(Command::Stop));
    }

    #[test]
    fn recusa_degrau_fora_do_intervalo() {
        let fps = r#"{"cmd":"quality","quality":{"width":1280,"height":720,"fps":0,"maxBitrate":1}}"#;
        let side = r#"{"cmd":"quality","quality":{"width":1,"height":720,"fps":30,"maxBitrate":1}}"#;
        let rate = r#"{"cmd":"quality","quality":{"width":1280,"height":720,"fps":30,"maxBitrate":0}}"#;
        let fast = r#"{"cmd":"quality","quality":{"width":1280,"height":720,"fps":61,"maxBitrate":1}}"#;
        for line in [fps, side, rate, fast] {
            assert!(parse_command(line).is_err(), "{line}");
        }
    }

    #[test]
    fn recusa_comando_desconhecido_ou_quebrado() {
        assert!(parse_command(r#"{"cmd":"explode"}"#).is_err());
        assert!(parse_command("não é json").is_err());
        assert!(parse_command(r#"{"cmd":"start","url":"x"}"#).is_err());
    }

    #[test]
    fn eventos_saem_numa_linha_com_o_nome_no_campo_event() {
        assert_eq!(
            event_line(&Event::Published { codec: "h264".into(), audio: true, max: None, gpu: None, refused: vec![] }),
            r#"{"event":"published","codec":"h264","audio":true}"#
        );
        let max = Some(Largest { width: 1920, height: 1088, fps: 60 });
        assert_eq!(
            event_line(&Event::Published {
                codec: "h264".into(),
                audio: true,
                max,
                gpu: Some("RTX 4070".into()),
                refused: vec!["NVENC H.265 · x".into()],
            }),
            r#"{"event":"published","codec":"h264","audio":true,"max":{"width":1920,"height":1088,"fps":60},"gpu":"RTX 4070","refused":["NVENC H.265 · x"]}"#
        );
        assert_eq!(
            event_line(&Event::Error { code: ErrorCode::CaptureDenied, message: "x".into() }),
            r#"{"event":"error","code":"capture_denied","message":"x"}"#
        );
        assert_eq!(
            event_line(&Event::Capturing { width: 2560, height: 1440 }),
            r#"{"event":"capturing","width":2560,"height":1440}"#
        );
        let encoder = EncoderInfo {
            codec: "h265".into(),
            api: "nvenc".into(),
            name: "NVENC".into(),
            hardware: true,
            max_width: 8192,
            max_height: 8192,
            max_fps: 60,
        };
        assert_eq!(
            event_line(&Event::Capabilities { supported: true, encoders: vec![encoder] }),
            r#"{"event":"capabilities","supported":true,"encoders":[{"codec":"h265","api":"nvenc","name":"NVENC","hardware":true,"maxWidth":8192,"maxHeight":8192,"maxFps":60}]}"#
        );
    }
}
