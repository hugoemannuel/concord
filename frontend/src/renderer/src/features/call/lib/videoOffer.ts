import { highH264Required, keepHighH264 } from './screenH264Profile'

// Os codecs que cada vídeo oferece ao servidor. O SDK não deixa escolher nem dá
// acesso ao transceiver antes da oferta, daí o desvio no addTransceiver. A regra de
// hoje: o H.264 da tela só no High quando a placa só codifica nele (ADR 0049).

const isScreenVideo = (track: MediaStreamTrack | string): boolean =>
  typeof track !== 'string' && track.kind === 'video' && !!track.getSettings().displaySurface

function prefer(transceiver: RTCRtpTransceiver, track: MediaStreamTrack | string): void {
  if (!highH264Required() || !isScreenVideo(track)) return
  const codecs = globalThis.RTCRtpSender?.getCapabilities('video')?.codecs
  if (!codecs) return
  try {
    transceiver.setCodecPreferences(keepHighH264(codecs))
  } catch {
    /* Sem a preferência a live sai como antes (H.264 no processador). */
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
    prefer(transceiver, track)
    return transceiver
  }
}
