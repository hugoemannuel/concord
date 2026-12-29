// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/showDriver.ts): mantenha os dois iguais.
// Quem dispara o trenó e os presentes "de vez em quando". Os dois relógios
// correm o tempo todo enquanto o show está montado; com a janela em segundo
// plano (ou "reduzir movimento") o disparo é só pulado, então voltar para a
// janela não reinicia a espera curta do começo. Na hora da leva, quem sorteia
// e conta é o servidor (requestWave); sem ele cai a leva de enfeite. Sem React,
// para testar com o relógio falso.

import type { ShowAction } from './festiveShow'
import { createTicker } from './festiveTicker'
import { flybyDelay, flybyPass, goldenPass } from './flyby'
import { giftDelay, giftsFrom, giftWave, goldenDrop, type Gift, type GiftSpec } from './giftDrop'
import { sleighWave } from './sleighDrop'
import type { WavePlan } from './wavePlan'

export interface ShowDeps {
  dispatch: (action: ShowAction) => void
  /** Pode entrar algo em cena agora? (janela em foco, sem "reduzir movimento") */
  canPlay: () => boolean
  rand?: () => number
  /** Pede a leva ao servidor. Sem ele (testes, enfeite puro) cai a leva sorteada aqui. */
  requestWave?: () => Promise<WavePlan>
}

/** Numeração dos presentes da sessão: cada um é a `key` do seu elemento. */
let nextGiftId = 1

const numbered = (wave: Gift[]): Gift[] => {
  nextGiftId += wave.length
  return wave
}

/** Uma leva de enfeite nova, com ids que nunca se repetem na sessão. */
export function nextWave(rand: () => number = Math.random): Gift[] {
  return numbered(giftWave(rand, nextGiftId))
}

/** A leva que o servidor mandou, numerada como as outras. */
export function serverWave(specs: GiftSpec[], rand: () => number = Math.random): Gift[] {
  return numbered(giftsFrom(specs, rand, nextGiftId))
}

const LOCAL: WavePlan = { kind: 'local' }

/** Liga os dois relógios e devolve a função que os desliga. */
export function startShow({ dispatch, canPlay, rand = Math.random, requestWave }: ShowDeps): () => void {
  let stopped = false
  let goldenTimer: ReturnType<typeof setTimeout> | null = null

  /** O Papai Noel dourado entra agora; o presente dourado sai quando ele chega ao meio. */
  const flyGolden = (spec: GiftSpec): void => {
    const pass = goldenPass(rand)
    dispatch({ type: 'fly', pass })
    goldenTimer = setTimeout(() => {
      goldenTimer = null
      dispatch({ type: 'wave', gifts: numbered([goldenDrop(spec, pass, rand, nextGiftId)]) })
    }, pass.duration * 500)
  }

  const play = (plan: WavePlan): void => {
    // A resposta pode chegar com o show desligado ou a janela já sem foco.
    if (stopped || !canPlay() || plan.kind === 'none') return
    if (plan.kind === 'local') dispatch({ type: 'wave', gifts: nextWave(rand) })
    else if (plan.santa) flyGolden(plan.gifts[0])
    else dispatch({ type: 'wave', gifts: serverWave(plan.gifts, rand) })
  }

  const sleigh = createTicker({
    nextDelay: (first) => flybyDelay(first, rand),
    onTick: () => {
      if (!canPlay()) return
      // O Papai Noel joga uns presentes de enfeite pelo caminho.
      const pass = flybyPass(rand)
      dispatch({ type: 'fly', pass, gifts: numbered(sleighWave(pass, rand, nextGiftId)) })
    }
  })
  const gifts = createTicker({
    nextDelay: (first) => giftDelay(first, rand),
    onTick: () => {
      if (!canPlay()) return
      if (!requestWave) play(LOCAL)
      else void requestWave().catch(() => LOCAL).then(play)
    }
  })
  sleigh.start()
  gifts.start()
  return () => {
    stopped = true
    sleigh.stop()
    gifts.stop()
    if (goldenTimer !== null) clearTimeout(goldenTimer)
  }
}
