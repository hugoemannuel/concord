//! A camada de baixo da live (720p30): quem tem internet fraca ou vê pequeno.
//! Igual à da live do Chromium (screenSimulcast.ts).

use livekit::options::{VideoEncoding, VideoPreset};

use crate::size::{fit, SMALLEST};

const HEIGHT: u32 = 720;
const BITRATE: u64 = 3_000_000;
const FPS: f64 = 30.0;

/// Quantas vezes ela é menor que a principal, que muda de tamanho com a live no ar
/// (janela redimensionada, outro degrau). Fonte menor que 720p vai do tamanho que está.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn low_scale(size: (u32, u32)) -> f64 {
    // Janela alta e estreita: reduzir mais daria um vídeo que a placa recusa.
    let narrow = f64::from(size.0) / f64::from(SMALLEST.0);
    (f64::from(size.1) / f64::from(HEIGHT)).min(narrow).max(1.0)
}

/// Só existe se pedida e se a principal for maior que ela.
pub fn low_layer(size: (u32, u32), simulcast: bool) -> Option<VideoPreset> {
    if !simulcast || size.1 <= HEIGHT {
        return None;
    }
    let (width, height) = fit(size, (u32::MAX, HEIGHT));
    Some(VideoPreset { width, height, encoding: VideoEncoding { max_bitrate: BITRATE, max_framerate: FPS } })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn camada_de_720p_so_acima_de_720p_e_se_pedida() {
        let layer = low_layer((1920, 1080), true).unwrap();
        assert_eq!((layer.width, layer.height), (1280, 720));
        assert_eq!(layer.encoding.max_bitrate, 3_000_000);
        assert!(low_layer((1920, 1080), false).is_none());
        assert!(low_layer((1280, 720), true).is_none());
    }

    #[test]
    fn a_camada_segue_em_720p_quando_a_principal_muda_de_tamanho() {
        assert_eq!(low_scale((3840, 2160)), 3.0);
        assert_eq!(low_scale((1920, 1080)), 1.5);
        assert_eq!(low_scale((800, 600)), 1.0);
        assert_eq!(low_scale((480, 2000)), 1.5);
    }

    #[test]
    fn camada_de_720p_mantem_a_proporcao_da_fonte() {
        let layer = low_layer((3440, 1440), true).unwrap();
        assert_eq!((layer.width, layer.height), (1720, 720));
    }
}
