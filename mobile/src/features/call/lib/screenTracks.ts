// A faixa de vídeo de cada transmissão que estou assistindo, por pessoa (a tela de assistir lê
// daqui). Sem o SDK, para rodar no Jest: quem ouve a sala é o livekitMedia.

export function createScreenTracks<T>() {
  const tracks = new Map<string, T>()
  const listeners = new Set<(userId: string) => void>()
  const emit = (userId: string): void => listeners.forEach((l) => l(userId))
  return {
    get: (userId: string): T | undefined => tracks.get(userId),
    /** Avisa quando a faixa de alguém chega ou sai. Devolve o "desligar". */
    onChange(listener: (userId: string) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    arrived(userId: string, track: T): void {
      tracks.set(userId, track)
      emit(userId)
    },
    /** A antiga pode sair depois de a nova chegar (troca de codec no ar): só apaga se ainda é ela. */
    left(userId: string, track: T): void {
      if (tracks.get(userId) !== track) return
      tracks.delete(userId)
      emit(userId)
    },
    clear: (): void => tracks.clear()
  }
}
