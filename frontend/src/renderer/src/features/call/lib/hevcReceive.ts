// Este aparelho abre o H.265 das lives? Não quando o Chromium não o anuncia (sem
// decodificador na placa, ou com a marca de 3 dias) nem quando ele já falhou nesta
// sessão. O servidor escolhe o codec pelo que a CONEXÃO inteira anunciou, inclusive nos
// vídeos que eu envio: quem não abre o H.265 não pode citá-lo em nenhum deles
// (videoOffer), senão recebe a live em H.265 e fica sem imagem. Ver docs/adr/0139.

const isHevc = (codec: { mimeType: string }): boolean =>
  codec.mimeType.toLowerCase() === 'video/h265'

let dropped = false

/** O H.265 falhou de vez aqui: as próximas conexões desta sessão ficam sem ele. */
export function setHevcDropped(on: boolean): void {
  dropped = on
}

export function receivesHevc(): boolean {
  if (dropped) return false
  const codecs = globalThis.RTCRtpReceiver?.getCapabilities?.('video')?.codecs
  return !codecs || codecs.some(isHevc)
}

export const withoutHevc = <T extends { mimeType: string }>(codecs: T[]): T[] =>
  codecs.filter((codec) => !isHevc(codec))

let refused = false

/** O navegador recusou a oferta sem o H.265 (videoOffer): ele continua anunciado, e a live pode vir nele. */
export function setHevcOfferRefused(on: boolean): void {
  refused = on
}

export const hevcOfferRefused = (): boolean => refused
