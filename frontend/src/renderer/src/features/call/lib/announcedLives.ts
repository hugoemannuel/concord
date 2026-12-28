// Quem está ao vivo segundo a chamada (call:screen), e não segundo a sala de mídia. É a
// diferença entre "acabou" e "está trocando de janela", quando a live some da sala por um
// instante (docs/adr/0150). Só a lista: quem a preenche é o announcedLivesStart.

let announced: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()

export const liveAnnounced = (userId: string): boolean => announced.has(userId)

export function setAnnouncedLives(userIds: string[]): void {
  announced = new Set(userIds)
  listeners.forEach((listener) => listener())
}

/** Avisa quando a lista muda; devolve o "desligar". */
export function onLivesAnnounced(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
