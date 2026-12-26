import { receivesHevc, setHevcOfferRefused, withoutHevc } from './hevcReceive'
import { highH264Required, keepHighH264 } from './screenH264Profile'

// Os codecs que cada vídeo oferece ao servidor. O SDK não deixa escolher nem dá
// acesso ao transceiver antes da oferta, daí o desvio no addTransceiver. As regras:
// - o H.264 da tela só no High quando a placa só codifica nele (ADR 0049);
// - quem não abre o H.265 não o cita em vídeo nenhum, nem no que envia: o servidor
//   junta os codecs da conexão inteira e mandaria a live nele (ADR 0139).

const isScreenVideo = (track: MediaStreamTrack | string): boolean =>
  typeof track !== 'string' && track.kind === 'video' && !!track.getSettings().displaySurface

const isVideo = (track: MediaStreamTrack | string): boolean =>
  (typeof track === 'string' ? track : track.kind) === 'video'

type Rule = (codecs: RTCRtpCodec[]) => RTCRtpCodec[]

/** As regras que valem para esse vídeo agora ([] = segue o padrão do navegador). */
function rulesFor(track: MediaStreamTrack | string): Rule[] {
  const rules: Rule[] = []
  if (isVideo(track) && !receivesHevc()) rules.push(withoutHevc)
  if (highH264Required() && isScreenVideo(track)) rules.push(keepHighH264)
  return rules
}

function prefer(
  transceiver: RTCRtpTransceiver,
  track: MediaStreamTrack | string,
  direction?: RTCRtpTransceiverDirection
): void {
  const rules = rulesFor(track)
  if (rules.length === 0) return
  const side = direction === 'recvonly' ? globalThis.RTCRtpReceiver : globalThis.RTCRtpSender
  const codecs = side?.getCapabilities('video')?.codecs
  if (!codecs) return
  const wanted = rules.reduce((left, rule) => rule(left), codecs)
  // Nada a tirar (o Firefox nem tem o H.265): segue o padrão do navegador.
  if (wanted.length === codecs.length) return
  try {
    transceiver.setCodecPreferences(wanted)
  } catch {
    // Sem a preferência o vídeo sai como antes: H.264 no processador, ou o H.265 na oferta, e
    // aí a live pode vir nele. A telemetria da falha conta (screenHevcFailure).
    if (rules.includes(withoutHevc)) setHevcOfferRefused(true)
  }
}

const installed = new WeakSet<object>()

/** Vale para os próximos addTransceiver, incluindo a reserva da tela, criada depois. */
export function installVideoOffer(
  target: Pick<RTCPeerConnection, 'addTransceiver'> | undefined = globalThis.RTCPeerConnection
    ?.prototype
): void {
  if (!target || installed.has(target)) return
  installed.add(target)
  const original = target.addTransceiver
  target.addTransceiver = function (
    this: RTCPeerConnection,
    track: MediaStreamTrack | string,
    init?: RTCRtpTransceiverInit
  ): RTCRtpTransceiver {
    const transceiver = original.call(this, track, init)
    prefer(transceiver, track, init?.direction)
    return transceiver
  }
}
