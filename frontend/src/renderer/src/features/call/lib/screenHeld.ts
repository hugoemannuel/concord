// O quadro de uma live segue no lugar enquanto a assinatura dela é refeita, ou enquanto a
// pessoa troca a janela que transmite (docs/adr/0150): sem isso a tela cheia sairia e a janela flutuante, que fecha quando a live some, fecharia. A
// imagem em si o Chromium apaga quando a faixa antiga acaba. Ver docs/adr/0139.

type Streams = Record<string, MediaStream>

export class HeldScreens {
  private last: Streams = {}
  private held = new Map<string, { stream: MediaStream; timer: ReturnType<typeof setTimeout> }>()

  constructor(private readonly onExpire: () => void) {}

  /** Segura o stream de agora por até `ms`, ou até o novo chegar. */
  hold(userId: string, ms: number): void {
    const stream = this.last[userId]
    this.release(userId)
    if (!stream) return
    const timer = setTimeout(() => {
      this.held.delete(userId)
      delete this.last[userId]
      this.onExpire()
    }, ms)
    this.held.set(userId, { stream, timer })
  }

  /** Segura quem estava com imagem e sumiu de `streams` (quem já está segurado não ganha prazo). */
  holdMissing(streams: Streams, userIds: string[], ms: number): void {
    for (const userId of userIds) {
      if (!streams[userId] && !this.held.has(userId)) this.hold(userId, ms)
    }
  }

  /** As lives da sala, com as seguradas no lugar das que sumiram. */
  fill(streams: Streams): Streams {
    const out = { ...streams }
    for (const [userId, { stream }] of this.held) {
      if (!streams[userId]) out[userId] = stream
      else if (streams[userId] !== stream) this.release(userId)
    }
    this.last = out
    return out
  }

  /** De quem é cada stream segurado agora. */
  users(): string[] {
    return [...this.held.keys()]
  }

  /** Quem não assisto mais (ou parou de transmitir) sai na hora. */
  keepOnly(userIds: string[]): void {
    for (const userId of [...this.held.keys()]) if (!userIds.includes(userId)) this.release(userId)
  }

  private release(userId: string): void {
    clearTimeout(this.held.get(userId)?.timer)
    this.held.delete(userId)
  }
}
