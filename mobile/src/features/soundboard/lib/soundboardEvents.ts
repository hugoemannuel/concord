import { realtime } from '../../../shared/api/realtime'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useUserAudioStore } from '../../call/store/userAudioStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { soundFileUrl } from '../api/soundboard'
import { useSoundboardStore } from '../store/soundboardStore'
import { clipPlayer } from './soundboardPlayer'
import { badgeDurationMs, canTrigger, shouldPlay } from './soundboardRules'

interface PlayedPayload {
  call_id?: string
  sound?: { id: string; name: string; emoji?: string | null; duration_ms: number }
  user?: { id: string }
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()
const board = () => useSoundboardStore.getState()

function playClip(soundId: string, volume: number, onEnded: () => void): void {
  ensureMediaToken()
    .then((token) => clipPlayer.play(soundFileUrl(soundId, token), volume, onEnded))
    .catch(onEnded)
}

/** Alguém tocou um som na minha chamada: selo no quadro dela e, se eu estiver ouvindo, o áudio. */
function onPlayed({ call_id, sound, user }: PlayedPayload): void {
  const session = useCallSessionStore.getState()
  if (!sound || !user || session.phase !== 'active' || session.callId !== call_id) return
  const token = board().startPlay(user.id, sound)
  const end = (): void => board().endPlay(user.id, token)
  clearTimeout(timers.get(user.id))
  timers.set(user.id, setTimeout(end, badgeDurationMs(sound.duration_ms)))
  const volume = board().volume
  const listening = shouldPlay({
    deafened: useVoiceControlsStore.getState().deafened,
    localMuted: useUserAudioStore.getState().get(user.id).muted,
    volume
  })
  if (listening) playClip(sound.id, volume, end)
}

/** Eventos `call:soundboard` e `soundboard:*` do servidor. */
export function handleSoundboardEvent(event: WsEvent): void {
  if (event.type === 'call:soundboard') onPlayed(event.payload as PlayedPayload)
  else if (event.type.startsWith('soundboard:')) board().applySoundEvent(event)
}

/** Saí da chamada: para o que estiver tocando e tira os selos. */
export function stopSoundboard(): void {
  timers.forEach((t) => clearTimeout(t))
  timers.clear()
  clipPlayer.stopAll()
  board().clearPlays()
}

/** Toca um som na chamada (o servidor repassa para todos, eu incluso). */
export function triggerSound(soundId: string): void {
  const { phase, kind, callId } = useCallSessionStore.getState()
  const { muted, deafened } = useVoiceControlsStore.getState()
  const check = canTrigger({ phase, kind, callId, muted, deafened })
  if (check === 'muted') showToast('Desative o mudo para tocar áudios na chamada.')
  if (check !== 'ok') return
  realtime.sendEvent('call:soundboard', { call_id: callId, sound_id: soundId })
}
