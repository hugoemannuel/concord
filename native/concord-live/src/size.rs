//! Tamanho e ritmo dos quadros: a mesma regra do Electron (captureSize em
//! screenShareQuality.ts) — cabe na caixa do degrau, sem ampliar nem mudar a
//! proporção. Lados pares: os encoders H.264 por placa recusam ímpares.

use std::time::Duration;

/// Tamanho da fonte dentro da caixa (largura × altura), sem ampliar.
pub fn fit(source: (u32, u32), bounds: (u32, u32)) -> (u32, u32) {
    let (width, height) = (source.0.max(1) as f64, source.1.max(1) as f64);
    let scale = (bounds.0 as f64 / width).min(bounds.1 as f64 / height).min(1.0);
    (even((width * scale).floor() as u32), even((height * scale).floor() as u32))
}

/// Os encoders por placa recusam vídeo pequeno demais (cada marca tem o seu mínimo).
const SMALLEST: (u32, u32) = (320, 180);

/// O vídeo da live: a fonte dentro da caixa. Uma janela encolhida quase até sumir é
/// ampliada até o mínimo, na proporção dela enquanto couber.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn video(source: (u32, u32), bounds: (u32, u32)) -> (u32, u32) {
    let (width, height) = fit(source, bounds);
    let wanted = (f64::from(SMALLEST.0) / f64::from(width)).max(f64::from(SMALLEST.1) / f64::from(height));
    if wanted <= 1.0 {
        return (width, height);
    }
    let side = |side, bound, smallest| even((f64::from(side) * wanted) as u32).min(bound).max(smallest);
    (side(width, bounds.0, SMALLEST.0), side(height, bounds.1, SMALLEST.1))
}

/// O que o WebRTC faz com um limite de tamanho (`scale_resolution_down_to`): reduz para
/// caber nele, virado para o lado da fonte (janela em pé, limite em pé).
#[cfg_attr(not(windows), allow(dead_code))]
pub fn within(size: (u32, u32), limit: (u32, u32)) -> (u32, u32) {
    let turned = (size.0 < size.1) != (limit.0 < limit.1);
    fit(size, if turned { (limit.1, limit.0) } else { limit })
}

fn even(side: u32) -> u32 {
    (side & !1).max(2)
}

/// Intervalo entre quadros no fps do degrau.
pub fn frame_interval(fps: u32) -> Duration {
    Duration::from_micros(1_000_000 / u64::from(fps.max(1)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reduz_para_caber_na_caixa_mantendo_a_proporcao() {
        assert_eq!(fit((2560, 1440), (1920, 1080)), (1920, 1080));
        assert_eq!(fit((3440, 1440), (1920, 1080)), (1920, 802));
        assert_eq!(fit((1920, 1200), (1280, 720)), (1152, 720));
    }

    #[test]
    fn nunca_amplia_a_fonte() {
        assert_eq!(fit((1280, 720), (1920, 1080)), (1280, 720));
    }

    #[test]
    fn lados_sempre_pares_e_no_minimo_2() {
        assert_eq!(fit((1366, 767), (2560, 1440)), (1366, 766));
        assert_eq!(fit((1, 1), (1920, 1080)), (2, 2));
        assert_eq!(fit((0, 0), (1920, 1080)), (2, 2));
    }

    /// Regressão: a placa recusava a janela encolhida e a live saía do motor nativo.
    #[test]
    fn janela_minuscula_vira_o_menor_video_que_a_placa_aceita() {
        let uhd = (3840, 2160);
        assert_eq!(video((140, 40), uhd), (630, 180));
        assert_eq!(video((136, 600), uhd), (320, 1410));
        assert_eq!(video((1, 1), uhd), (320, 320));
        assert_eq!(video((3840, 40), uhd), (3840, 180));
        assert_eq!(video((320, 180), uhd), (320, 180));
        assert_eq!(video((2560, 1440), (1920, 1080)), (1920, 1080));
    }

    #[test]
    fn o_limite_acompanha_a_janela_em_pe() {
        assert_eq!(within((3840, 2160), (1920, 1080)), (1920, 1080));
        assert_eq!(within((1080, 2160), (1920, 1080)), (960, 1920));
        assert_eq!(within((360, 800), (1920, 1080)), (360, 800));
    }

    #[test]
    fn intervalo_do_fps() {
        assert_eq!(frame_interval(30), Duration::from_micros(33_333));
        assert_eq!(frame_interval(60), Duration::from_micros(16_666));
        assert_eq!(frame_interval(0), Duration::from_secs(1));
    }
}
