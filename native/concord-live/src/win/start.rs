//! O que o app pediu para uma live.

use super::audio::Sound;
use super::target::Target;
use crate::protocol::{CodecChoice, Command, EncoderChoice, Quality, Source};

#[derive(Debug)]
pub struct Start {
    pub url: String,
    pub token: String,
    pub quality: Quality,
    pub encoder: EncoderChoice,
    pub codec: CodecChoice,
    audio: bool,
    pub simulcast: bool,
    pub source: Source,
    pub border: bool,
    pub preview: bool,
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
    pub fn sound(&self, target: Target) -> Option<Sound> {
        if !self.audio {
            return None;
        }
        match target {
            Target::Window(_) => target.process().map(Sound::Only),
            Target::Monitor(_) => self.app_pid.map(Sound::AllBut),
        }
    }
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
    fn start_sem_fonte_e_recusado() {
        assert!(Start::from_command(Command::Stop).is_err());
    }
}
