//! Os cabeçalhos (VPS/SPS/PPS) do H.264 e do H.265 no quadro-chave: quem entra
//! no meio da live precisa deles, e nem todo encoder os repete.

use std::borrow::Cow;

use crate::win::encoder::Codec;

/// O tipo de cada NAL de um trecho no formato Annex B (00 00 01 …).
fn nal_types(codec: Codec, data: &[u8]) -> impl Iterator<Item = u8> + '_ {
    data.windows(4).filter(|w| w[..3] == [0, 0, 1]).map(move |w| match codec {
        Codec::H265 => (w[3] >> 1) & 0x3f,
        _ => w[3] & 0x1f,
    })
}

fn has_parameters(codec: Codec, data: &[u8]) -> bool {
    let sps = if codec == Codec::H265 { 33 } else { 7 };
    // Os cabeçalhos vêm antes da imagem: basta olhar o começo.
    nal_types(codec, &data[..data.len().min(1024)]).any(|kind| kind == sps)
}

pub fn with_headers<'a>(codec: Codec, key: bool, data: &'a [u8], headers: &[u8]) -> Cow<'a, [u8]> {
    if codec == Codec::Av1 || !key || headers.is_empty() || has_parameters(codec, data) {
        return Cow::Borrowed(data);
    }
    Cow::Owned([headers, data].concat())
}

#[cfg(test)]
mod tests {
    use super::*;

    const SPS: [u8; 6] = [0, 0, 0, 1, 0x67, 1];
    const IDR: [u8; 6] = [0, 0, 0, 1, 0x65, 2];

    #[test]
    fn quadro_chave_sem_cabecalho_ganha_um() {
        assert_eq!(with_headers(Codec::H264, true, &IDR, &SPS)[..], [SPS, IDR].concat());
    }

    #[test]
    fn nao_repete_o_que_ja_veio_nem_mexe_nos_outros() {
        let complete = [SPS, IDR].concat();
        assert_eq!(with_headers(Codec::H264, true, &complete, &SPS)[..], complete);
        assert_eq!(with_headers(Codec::H264, false, &IDR, &SPS)[..], IDR);
        assert_eq!(with_headers(Codec::Av1, true, &IDR, &SPS)[..], IDR);
    }

    #[test]
    fn h265_tem_outra_numeracao() {
        // 0x42 = SPS (33 << 1); 0x26 = IDR (19 << 1).
        assert!(has_parameters(Codec::H265, &[0, 0, 1, 0x42, 1]));
        assert!(!has_parameters(Codec::H265, &[0, 0, 1, 0x26, 1]));
    }
}
