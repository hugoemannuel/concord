//! O papel de cada encoder na live. Sem o principal não há live; a camada de baixo e a
//! reserva em H.264 podem faltar, e a falha delas nunca pode derrubar o principal.

use super::{Codec, Config, Working};
use crate::protocol::MAX_FPS;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Main,
    Low,
    Backup,
}

impl Role {
    /// `works`: o que a live publicou; `None` = ela ainda não começou.
    pub fn of(codec: Codec, fps: f64, works: Option<Working>) -> Self {
        let Some(works) = works else { return Self::Main };
        if works.codec.is_some_and(|main| main != codec) {
            return Self::Backup;
        }
        // Na placa, a principal vai sempre com o limite de 60 (plan.rs); a de baixo, com 30.
        if works.low && fps < f64::from(MAX_FPS) {
            return Self::Low;
        }
        Self::Main
    }
}

impl Config {
    pub fn role(&self, works: Option<Working>) -> Role {
        Role::of(self.codec, self.fps, works)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn so_o_encoder_principal_segura_a_live() {
        let live = Working { codec: Some(Codec::H265), max: (3840, 2160), low: true, backup: true };
        assert_eq!(Role::of(Codec::H265, 60.0, Some(live)), Role::Main);
        assert_eq!(Role::of(Codec::H265, 30.0, Some(live)), Role::Low);
        assert_eq!(Role::of(Codec::H264, 60.0, Some(live)), Role::Backup);
        assert_eq!(Role::of(Codec::H264, 30.0, Some(live)), Role::Backup);
        // Live em H.264: ele é o principal. Sem camada de baixo, um só encoder é a live.
        let h264 = Working { codec: Some(Codec::H264), low: false, backup: false, ..live };
        assert_eq!(Role::of(Codec::H264, 30.0, Some(h264)), Role::Main);
        assert_eq!(Role::of(Codec::H265, 30.0, None), Role::Main);
    }
}
