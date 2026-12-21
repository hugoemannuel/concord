import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'
import { micOpen } from './pushToTalk'

// O portão do apertar para falar (ADR 0110): um ganho no caminho do microfone,
// 1 com a tecla apertada (ou na detecção de voz) e 0 com ela solta. A faixa
// enviada é sempre a mesma: nada de mudo no LiveKit nem aviso aos outros a cada
// toque. O atraso ao soltar é marcado no relógio do áudio, que não depende dos
// timers da página.

/** Constante de tempo da abertura e do fechamento: sem estalo e sem demora perceptível. */
const FADE_SECONDS = 0.005

function isOpen(): boolean {
  return micOpen(usePushToTalkStore.getState(), useTalkKeyStore.getState().held)
}

/**
 * Avisa quando o portão abre ou fecha. `closeDelay`: segundos a esperar antes de
 * fechar (0 ao abrir e ao trocar de modo ou de tecla).
 */
export function followTalk(onChange: (open: boolean, closeDelay: number) => void): {
  /** Como está agora. */
  open: boolean
  stop: () => void
} {
  let open = isOpen()
  const sync = (closeDelay: number): void => {
    const next = isOpen()
    if (next === open) return
    open = next
    onChange(next, next ? 0 : closeDelay)
  }
  const offKey = useTalkKeyStore.subscribe(() =>
    sync(usePushToTalkStore.getState().releaseMs / 1000)
  )
  const offPrefs = usePushToTalkStore.subscribe(() => sync(0))
  return {
    open,
    stop: () => {
      offKey()
      offPrefs()
    }
  }
}

export interface TalkGate {
  node: GainNode
  stop: () => void
}

export function createTalkGate(ctx: AudioContext): TalkGate {
  const node = ctx.createGain()
  const talk = followTalk((open, closeDelay) => {
    const now = ctx.currentTime
    // Tira o fechamento marcado: apertar de novo durante o atraso não corta a fala.
    node.gain.cancelScheduledValues(now)
    node.gain.setTargetAtTime(open ? 1 : 0, now + closeDelay, FADE_SECONDS)
  })
  node.gain.value = talk.open ? 1 : 0
  return { node, stop: talk.stop }
}
