/** A conexão aberta que leva o som da minha tela. */
export interface ScreenAudioLink {
  close: () => Promise<void>
}

export interface ScreenAudioInput {
  url: string
  /** Credencial da segunda conexão (`<userId>:screen`), que só publica a tela. */
  token: string
  /** Faixa de vídeo da minha tela: a permissão de captura dela serve também para o som. */
  videoTrackId: string
}

/** Liga e desliga o som da minha transmissão, sem deixar captura presa se eu parar enquanto ele ainda conecta. */
export function createScreenAudioShare(open: (input: ScreenAudioInput) => Promise<ScreenAudioLink | null>) {
  let link: ScreenAudioLink | null = null
  let turn = 0

  async function stop(): Promise<void> {
    turn++
    const old = link
    link = null
    await old?.close()
  }

  return {
    /** Devolve false se este aparelho não deixa capturar o som. */
    async start(input: ScreenAudioInput): Promise<boolean> {
      const closing = stop()
      // A minha vez é marcada antes de esperar: um stop() logo em seguida já a invalida.
      const mine = turn
      await closing
      const opened = await open(input)
      if (mine !== turn) {
        // Parei no meio do caminho: não é falha, só fecha o que abriu.
        await opened?.close()
        return true
      }
      link = opened
      return opened !== null
    },
    stop
  }
}
