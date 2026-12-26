// Pedido de fonte da live nativa esperando o modal do app (sem getDisplayMedia:
// quem captura é o helper). Um por vez, como o PendingDisplayRequest.

export class NativePick {
  private settlePending: ((sourceId: string | null) => void) | null = null

  /** Abre um pedido; o anterior, sem resposta, conta como cancelado. */
  open(): Promise<string | null> {
    this.settle(null)
    return new Promise((resolve) => (this.settlePending = resolve))
  }

  pending(): boolean {
    return this.settlePending !== null
  }

  /** O id escolhido, ou null = cancelou. */
  settle(sourceId: string | null): void {
    const settle = this.settlePending
    this.settlePending = null
    settle?.(sourceId)
  }
}
