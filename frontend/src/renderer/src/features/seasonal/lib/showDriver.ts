// Quem dispara o trenó e os presentes "de vez em quando". Os dois relógios
// correm o tempo todo enquanto o show está montado; com a janela em segundo
// plano (ou "reduzir movimento") o disparo é só pulado, então voltar para a
// janela não reinicia a espera curta do começo. Sem React, para testar com o
// relógio falso.

import type { ShowAction } from './festiveShow'
import { createTicker } from './festiveTicker'
import { flybyDelay, flybyPass } from './flyby'
import { giftDelay, giftWave, type Gift } from './giftDrop'

export interface ShowDeps {
  dispatch: (action: ShowAction) => void
  /** Pode entrar algo em cena agora? (janela em foco, sem "reduzir movimento") */
  canPlay: () => boolean
  rand?: () => number
}

/** Numeração dos presentes da sessão: cada um é a `key` do seu elemento. */
let nextGiftId = 1

/** Uma leva nova, com ids que nunca se repetem na sessão. */
export function nextWave(rand: () => number = Math.random): Gift[] {
  const wave = giftWave(rand, nextGiftId)
  nextGiftId += wave.length
  return wave
}

/** Liga os dois relógios e devolve a função que os desliga. */
export function startShow({ dispatch, canPlay, rand = Math.random }: ShowDeps): () => void {
  const sleigh = createTicker({
    nextDelay: (first) => flybyDelay(first, rand),
    onTick: () => {
      if (canPlay()) dispatch({ type: 'fly', pass: flybyPass(rand) })
    }
  })
  const gifts = createTicker({
    nextDelay: (first) => giftDelay(first, rand),
    onTick: () => {
      if (canPlay()) dispatch({ type: 'wave', gifts: nextWave(rand) })
    }
  })
  sleigh.start()
  gifts.start()
  return () => {
    sleigh.stop()
    gifts.stop()
  }
}
