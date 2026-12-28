import { useAuthStore } from '../../auth/store/authStore'
import { useSpeakingStore } from '../../call/store/speakingStore'
import { useMusicGainStore } from '../store/musicGainStore'
import { useMusicPrefsStore } from '../store/musicPrefsStore'
import { useMusicStore } from '../store/musicStore'
import { isMaestroIdentity } from './music'

// A música baixa para 35% quando alguém fala, desce em 150 ms e volta em 600 ms, depois de 600 ms sem fala (os números
// do desktop, music/lib/music.ts). Aqui em degraus: cada um atravessa para o tocador do aparelho.
export const DUCK_GAIN = 0.35
const ATTACK_MS = 150
const RELEASE_MS = 600
const HOLD_MS = 600
const TICK_MS = 100

/** O próximo ganho, um degrau mais perto do alvo. */
export function stepGain(gain: number, target: number, elapsedMs: number): number {
  const range = 1 - DUCK_GAIN
  if (target < gain) return Math.max(target, gain - (range * elapsedMs) / ATTACK_MS)
  return Math.min(target, gain + (range * elapsedMs) / RELEASE_MS)
}

function someoneElseSpeaks(): boolean {
  const meId = useAuthStore.getState().user?.id
  return useSpeakingStore.getState().speaking.some((id) => id !== meId && !isMaestroIdentity(id))
}

/** Baixa e sobe a música conforme a fala; parado (sem música ou no alvo) não gasta nada. Devolve o "desligar". */
export function trackDucking(): () => void {
  let timer: ReturnType<typeof setInterval> | null = null
  let lastSpeech = -Infinity

  const stop = (): void => {
    if (timer) clearInterval(timer)
    timer = null
  }
  const enabled = (): boolean => useMusicStore.getState().state !== null && useMusicPrefsStore.getState().ducking
  const tick = (): void => {
    const speaking = someoneElseSpeaks()
    if (speaking) lastSpeech = Date.now()
    const holding = speaking || Date.now() - lastSpeech < HOLD_MS
    const target = enabled() && holding ? DUCK_GAIN : 1
    const { gain } = useMusicGainStore.getState()
    const next = stepGain(gain, target, TICK_MS)
    if (next !== gain) useMusicGainStore.setState({ gain: next })
    // Segurando depois da última fala, o alvo muda sozinho daqui a pouco: continua.
    if (next === target && (target === 1 || speaking)) stop()
  }
  const wake = (): void => {
    if (!timer && (enabled() || useMusicGainStore.getState().gain !== 1)) timer = setInterval(tick, TICK_MS)
  }

  const offs = [useSpeakingStore.subscribe(wake), useMusicPrefsStore.subscribe(wake), useMusicStore.subscribe((now, before) => {
    if ((now.state === null) !== (before.state === null)) wake()
  })]
  return () => {
    stop()
    offs.forEach((off) => off())
  }
}
