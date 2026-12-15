// Os quadros de uma pessoa no palco: a tela e a câmera são coisas separadas.
// Transmitir a tela não esconde a câmera (issue #796): quem está com as duas
// ligadas aparece duas vezes, a live e a câmera, cada uma no seu quadro. Puro.

export interface StripFrame<T> {
  person: T
  /** A câmera; null = quadro de avatar (só com "Sem vídeo" ligado). */
  video: MediaStream | null
}

/**
 * Pessoas da faixa sob a live em destaque (ou sob o mosaico), na ordem dada.
 * Com câmera ligada a pessoa sempre entra, mesmo a que está em cima ou
 * transmitindo. Sem câmera, só com "Sem vídeo" ligado e se ela não tem um
 * quadro de live (em cima, ou como live/chip na própria faixa).
 */
export function stripPeopleFrames<T extends { id: string }>(
  people: T[],
  input: {
    availableScreens: string[]
    videoStreams: Record<string, MediaStream>
    showNonVideo: boolean
    exceptId?: string
  }
): StripFrame<T>[] {
  const frames: StripFrame<T>[] = []
  for (const person of people) {
    const video = input.videoStreams[person.id] ?? null
    if (video || (input.showNonVideo && !hasLiveFrame(person.id, input))) {
      frames.push({ person, video })
    }
  }
  return frames
}

function hasLiveFrame(id: string, input: { availableScreens: string[]; exceptId?: string }): boolean {
  return id === input.exceptId || input.availableScreens.includes(id)
}

/** A câmera ligada de uma pessoa (a minha é a local), ou null. */
export function personCamera(
  userId: string,
  meId: string,
  localCameraStream: MediaStream | null,
  videoStreams: Record<string, MediaStream>
): MediaStream | null {
  if (userId === meId) return localCameraStream
  return videoStreams[userId] ?? null
}

/**
 * Eu na faixa: com a câmera ligada sempre; sem câmera, só com "Sem vídeo"
 * ligado e se a minha live ainda não está no palco (em cima ou na faixa).
 */
export function showMeInStrip(input: {
  hasCamera: boolean
  showNonVideo: boolean
  hasLive: boolean
}): boolean {
  return input.hasCamera || (input.showNonVideo && !input.hasLive)
}
