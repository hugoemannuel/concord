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

export interface TalkGate {
  node: GainNode
  stop: () => void
}

function isOpen(): boolean {
  return micOpen(usePushToTalkStore.getState(), useTalkKeyStore.getState().held)
}

export function createTalkGate(ctx: AudioContext): TalkGate {
  const node = ctx.createGain()
  let open = isOpen()
  node.gain.value = open ? 1 : 0

  /** `closeDelay`: segundos que o portão ainda espera antes de fechar. */
  const sync = (closeDelay: number): void => {
    const next = isOpen()
    if (next === open) return
    open = next
    const now = ctx.currentTime
    // Tira o fechamento marcado: apertar de novo durante o atraso não corta a fala.
    node.gain.cancelScheduledValues(now)
    node.gain.setTargetAtTime(next ? 1 : 0, next ? now : now + closeDelay, FADE_SECONDS)
  }

  const offKey = useTalkKeyStore.subscribe(() =>
    sync(usePushToTalkStore.getState().releaseMs / 1000)
  )
  // Trocar de modo ou escolher a tecla vale na hora.
  const offPrefs = usePushToTalkStore.subscribe(() => sync(0))
  return {
    node,
    stop: () => {
      offKey()
      offPrefs()
    }
  }
}

/**
 * O portão sozinho, para o microfone sem o RNNoise (o worklet não carregou). Se
 * nem isto abrir, libera tudo e o erro sobe: melhor não entrar na chamada do que
 * transmitir com a tecla solta.
 */
export async function gateStream(
  raw: MediaStream
): Promise<{ stream: MediaStream; stop: () => void }> {
  const cleanup: (() => void)[] = [() => raw.getTracks().forEach((t) => t.stop())]
  const stop = (): void => cleanup.splice(0).forEach((run) => run())
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    cleanup.push(() => void ctx.close())
    const gate = createTalkGate(ctx)
    cleanup.push(gate.stop)
    const destination = ctx.createMediaStreamDestination()
    const { stream } = destination
    ctx.createMediaStreamSource(raw).connect(gate.node).connect(destination)
    cleanup.push(() => stream.getTracks().forEach((t) => t.stop()))
    if (ctx.state === 'suspended') await ctx.resume()
    return { stream, stop }
  } catch (err) {
    stop()
    throw err
  }
}
