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

/** O volume dos sons do app agora (0 a 2); 0 para quem está ensurdecido. */
export function festaVolume(
  call: { deafened: boolean; callId: string | null },
  volume: number
): number {
  if (call.deafened) return 0
  return (volume / 100) * (call.callId ? IN_CALL : 1)
}

const currentVolume = (): number =>
  festaVolume(useCallStore.getState(), useAppSoundsStore.getState().settings.volume)

/** Uma saída só da festa: fechar abaixa tudo junto. */
class Mixer {
  private readonly master: GainNode
  private readonly buffers = new Map<Name, Promise<AudioBuffer | null>>()
  private stopped = false

  constructor(private readonly context: AudioContext) {
    this.master = context.createGain()
    this.master.connect(context.destination)
  }

  load(name: Name): Promise<AudioBuffer | null> {
    const known = this.buffers.get(name)
    if (known) return known
    const pending = FILES[name]()
      .then((m) => this.context.decodeAudioData(dataUrlToBytes(m.default).buffer as ArrayBuffer))
      .catch(() => null)
    this.buffers.set(name, pending)
    return pending
  }

  async play(name: Name, level: number, rate = 1, pan = 0): Promise<void> {
    if (level <= 0) return
    const buffer = await this.load(name)
    if (!buffer || this.stopped) return
    const source = this.context.createBufferSource()
    const amp = this.context.createGain()
    const side = this.context.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = rate
    amp.gain.value = level
    side.pan.value = pan
    source.connect(amp).connect(side).connect(this.master)
    source.start()
  }

  stop(): void {
    this.stopped = true
    this.master.gain.setTargetAtTime(0, this.context.currentTime, FADE_S / 3)
    setTimeout(() => this.master.disconnect(), FADE_S * 1500)
  }
}

const SILENT: FestaSom = { music: () => {}, burst: () => {}, tick: () => {}, stop: () => {} }

/** Os sons de uma festa; sem áudio no aparelho, tudo fica mudo e nada quebra. */
export function createFestaSom(kind: FestaKind, rand: () => number = Math.random): FestaSom {
  const context = soundContext()
  if (!context) return SILENT
  const mixer = new Mixer(context)
  let lastBurst = 0
  // Baixa junto com a cena: o primeiro estouro não pode chegar atrasado.
  const names: Name[] = kind === 'ano_novo' ? [kind, 'estouro', 'tique'] : [kind, 'estouro']
  for (const name of names) void mixer.load(name)

  return {
    music: () => void mixer.play(kind, MUSIC_GAIN * currentVolume()),
    burst: (x) => {
      const now = Date.now()
      if (now - lastBurst < BURST_GAP_MS) return
      lastBurst = now
      const level = BURST_GAIN[kind] * (0.7 + 0.3 * rand()) * currentVolume()
      void mixer.play('estouro', level, 0.85 + 0.35 * rand(), (x - 0.5) * 1.2)
    },
    tick: () => void mixer.play('tique', TICK_GAIN * currentVolume()),
    stop: () => mixer.stop()
  }
}
