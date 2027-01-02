// Um áudio do app por vez: quem começa a tocar (a música da nota, um áudio do
// chat) para o anterior. Voz, sons da call e Maestro não entram aqui.

let stopCurrent: (() => void) | null = null

/** Passa a ser o áudio da vez. Devolve o "terminei". */
export function claimSoloAudio(stop: () => void): () => void {
  if (stopCurrent !== stop) stopCurrent?.()
  stopCurrent = stop
  return () => {
    if (stopCurrent === stop) stopCurrent = null
  }
}
