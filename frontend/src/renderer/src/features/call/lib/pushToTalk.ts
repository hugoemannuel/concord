import { isValidBinding, type Binding } from '../../settings/lib/keybinds'
import type { VoiceAudioSettings } from '../store/voiceAudioStore'
import { voiceActivityFor, type VoiceActivitySettings } from './voiceActivity'

// Regras do apertar para falar (ADR 0110): quando o modo vale, se o microfone
// está aberto e quando a tecla precisa ser escutada. Sem DOM nem store.

/** voice = detecção de voz (padrão); push = só com a tecla apertada. */
export type InputMode = 'voice' | 'push'

export interface PushToTalkPrefs {
  mode: InputMode
  /** Tecla ou botão do mouse, no formato dos atalhos; null = ainda não escolheu. */
  binding: Binding | null
  /** Quanto o microfone segue aberto depois de soltar, em ms. */
  releaseMs: number
}

export const RELEASE_MS_MAX = 2000
export const RELEASE_MS_STEP = 20

export const PUSH_TO_TALK_DEFAULTS: PushToTalkPrefs = {
  mode: 'voice',
  binding: null,
  releaseMs: 200
}

export function clampReleaseMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return PUSH_TO_TALK_DEFAULTS.releaseMs
  return Math.min(RELEASE_MS_MAX, Math.max(0, Math.round(value)))
}

/** Por que esta tecla não serve para falar (texto para a tela), ou null. */
export function talkKeyRefusal(binding: Binding, isMac: boolean): string | null {
  const key = binding.split('+').at(-1)
  if (key === 'Tab') return 'O Tab já serve para andar pela tela. Escolha outra tecla.'
  // Lá o sistema trata o Caps Lock como liga e desliga: soltar não chega ao app.
  if (key === 'Capslock' && isMac) return 'No Mac, o Caps Lock não serve para falar. Escolha outra tecla.'
  return null
}

/** Valor salvo → preferências válidas. */
export function normalizePushToTalk(raw: unknown): PushToTalkPrefs {
  const saved = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  return {
    mode: saved.mode === 'push' ? 'push' : 'voice',
    binding: isValidBinding(saved.binding) ? saved.binding : null,
    releaseMs: clampReleaseMs(saved.releaseMs)
  }
}

/**
 * O modo vale? Sem tecla escolhida continua a detecção de voz: a pessoa ficaria
 * muda sem ter como falar.
 */
export function pushToTalkOn(prefs: PushToTalkPrefs): boolean {
  return prefs.mode === 'push' && prefs.binding !== null
}

/** O microfone da chamada está aberto agora? (O mudo é outra coisa e vence.) */
export function micOpen(prefs: PushToTalkPrefs, held: boolean): boolean {
  return !pushToTalkOn(prefs) || held
}

/** Sensibilidade mínima do anel no apertar para falar (a padrão, −40 dB). */
const PUSH_MIN_SENSITIVITY = 60

/**
 * O detector do microfone. No apertar para falar ele não corta nada, só acende o
 * anel (e avisa o servidor de que a pessoa falou); a sensibilidade some da tela,
 * então um valor baixo de antes não pode esconder quem está falando.
 */
export function micVoiceActivity(
  audio: Pick<VoiceAudioSettings, 'detectionEnabled' | 'sensitivity'>,
  pushToTalk: boolean
): VoiceActivitySettings {
  if (!pushToTalk) {
    return { config: voiceActivityFor(audio.sensitivity), gate: audio.detectionEnabled }
  }
  return {
    config: voiceActivityFor(Math.max(audio.sensitivity, PUSH_MIN_SENSITIVITY)),
    gate: false
  }
}

export interface TalkKeyContext {
  prefs: PushToTalkPrefs
  /** Estado da chamada (callStore). */
  status: string
  /** A tela que testa a tecla (Configurações → Voz) está aberta. */
  testing: boolean
  /** Gravando um atalho: a tecla é da gravação. */
  recording: boolean
}

/** A tecla que o app precisa escutar agora, ou null (o hook global fica desligado). */
export function wantedTalkKey({ prefs, status, testing, recording }: TalkKeyContext): Binding | null {
  const inCall = status === 'active' || status === 'outgoing'
  if (recording || !(inCall || testing)) return null
  return pushToTalkOn(prefs) ? prefs.binding : null
}
