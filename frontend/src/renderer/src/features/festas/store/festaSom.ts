import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { dataUrlToBytes } from '../../call/lib/segmentation'
import { soundContext } from '../../call/lib/sounds'
import { useCallStore } from '../../call/store/callStore'
import type { FestaKind } from '../lib/agenda'

// A música de caixinha (domínio público: "Noite Feliz" e "Auld Lang Syne") e
// os estouros. Segue os sons do app: a mesma saída e o mesmo volume, calado
// para quem está ensurdecido, e mais baixo no meio de uma chamada.

const FILES = {
  natal: () => import('../../../assets/festas/noite-feliz.mp3?inline'),
  ano_novo: () => import('../../../assets/festas/ano-novo.mp3?inline'),
  estouro: () => import('../../../assets/festas/estouro-grave.mp3?inline'),
  tique: () => import('../../../assets/festas/tique.mp3?inline')
}

type Name = keyof typeof FILES

const MUSIC_GAIN = 0.5
const BURST_GAIN: Record<FestaKind, number> = { natal: 0.16, ano_novo: 0.34 }
const TICK_GAIN = 0.4
const IN_CALL = 0.45
/** Estouros quase juntos soam como um só. */
const BURST_GAP_MS = 130
const FADE_S = 0.7

export interface FestaSom {
  music(): void
  burst(x: number): void
  tick(): void
  stop(): void
}

function volume(): number {
  const call = useCallStore.getState()
  if (call.deafened) return 0
  return (useAppSoundsStore.getState().settings.volume / 100) * (call.callId ? IN_CALL : 1)
}

/** Os sons de uma festa; sem áudio no aparelho, tudo fica mudo e nada quebra. */
export function createFestaSom(kind: FestaKind, rand: () => number = Math.random): FestaSom {
  const context = soundContext()
  const master = context?.createGain() ?? null
  if (context && master) master.connect(context.destination)
  const buffers = new Map<Name, Promise<AudioBuffer | null>>()
  let stopped = false
  let lastBurst = 0

  const load = (name: Name): Promise<AudioBuffer | null> => {
    const known = buffers.get(name)
    if (known) return known
    const pending = FILES[name]()
      .then(
        (m) => context?.decodeAudioData(dataUrlToBytes(m.default).buffer as ArrayBuffer) ?? null
      )
      .catch(() => null)
    buffers.set(name, pending)
    return pending
  }

  const play = async (name: Name, gain: number, rate = 1, pan = 0): Promise<void> => {
    const level = gain * volume()
    if (!context || !master || level <= 0) return
    const buffer = await load(name)
    if (!buffer || stopped) return
    const source = context.createBufferSource()
    const amp = context.createGain()
    const side = context.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = rate
    amp.gain.value = level
    side.pan.value = pan
    source.connect(amp).connect(side).connect(master)
    source.start()
  }

  // Baixa junto com a cena: o primeiro estouro não pode chegar atrasado.
  void load(kind)
  void load('estouro')
  if (kind === 'ano_novo') void load('tique')

  return {
    music: () => void play(kind, MUSIC_GAIN),
    burst: (x) => {
      const now = Date.now()
      if (now - lastBurst < BURST_GAP_MS) return
      lastBurst = now
      void play(
        'estouro',
        BURST_GAIN[kind] * (0.7 + 0.3 * rand()),
        0.85 + 0.35 * rand(),
        (x - 0.5) * 1.2
      )
    },
    tick: () => void play('tique', TICK_GAIN),
    stop: () => {
      stopped = true
      if (!context || !master) return
      master.gain.setTargetAtTime(0, context.currentTime, FADE_S / 3)
      setTimeout(() => master.disconnect(), FADE_S * 1500)
    }
  }
}
