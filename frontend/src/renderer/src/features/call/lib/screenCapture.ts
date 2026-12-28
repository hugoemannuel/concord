import { notifyScreenShareEnded, stopStreamTracks } from './screenCleanup'
import { takeWindowAudio, type WindowAudio } from './windowAudio'

// A captura pelo Chromium entre a escolha da fonte e o ar, na live que começa e na
// troca de janela.

/** Janela no Windows: o som só do app dela entra no lugar do som de sistema da captura. */
export async function joinWindowSound(stream: MediaStream): Promise<WindowAudio | null> {
  const sound = await takeWindowAudio()
  if (!sound) return null
  stream.getAudioTracks().forEach((track) => {
    stream.removeTrack(track)
    track.stop()
  })
  stream.addTrack(sound.track)
  return sound
}

/** A captura não vai mais ao ar: para o som e a imagem, e a fonte deixa de valer no main. */
export function discardCapture(stream: MediaStream, sound: WindowAudio | null): void {
  sound?.stop()
  stopStreamTracks(stream)
  notifyScreenShareEnded()
}
