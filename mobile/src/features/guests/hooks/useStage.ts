import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallPeople } from '../../call/hooks/useCallPeople'
import { useMyVoice } from '../../call/hooks/useMyVoice'
import type { CallUser, VoiceState } from '../../call/lib/callTypes'
import { useCameraStore } from '../../call/store/cameraStore'
import { useParticipantsStore, voiceOf } from '../../call/store/participantsStore'
import { useScreenShareStore } from '../../call/store/screenShareStore'
import { useSpeakingStore } from '../../call/store/speakingStore'
import { useUserAudioStore } from '../../call/store/userAudioStore'
import { useGuestTag } from './useGuestTag'

/** Uma pessoa na call, com tudo o que o quadro dela mostra. */
export interface StagePerson {
  user: CallUser
  me: boolean
  speaking: boolean
  voice: VoiceState
  live: boolean
  camera: boolean
  localMuted: boolean
}

/** Eu e os outros na call, com o "· Visitante" no nome de quem é. */
export function useStagePeople(): StagePerson[] {
  const me = useAuthStore((s) => s.user)
  const others = useCallPeople()
  const tag = useGuestTag()
  const myVoice = useMyVoice()
  const voice = useParticipantsStore((s) => s.voice)
  const speaking = useSpeakingStore((s) => s.speaking)
  const sharers = useScreenShareStore((s) => s.sharers)
  const cameras = useCameraStore((s) => s.cameras)
  const audio = useUserAudioStore((s) => s.settings)
  return (me ? [me, ...others] : others).map((user) => ({
    user: tag(user),
    me: user.id === me?.id,
    speaking: speaking.includes(user.id),
    voice: user.id === me?.id ? myVoice : voiceOf(voice, user.id),
    live: sharers.includes(user.id),
    camera: cameras.includes(user.id),
    localMuted: audio[user.id]?.muted ?? false
  }))
}

/** A minha transmissão, as que assisto e a minha câmera. */
export function useStageScreens(): { sharing: boolean; watching: string[]; cameraOn: boolean } {
  const { sharing, watching } = useScreenShareStore(useShallow((s) => ({ sharing: s.sharing, watching: s.watching })))
  const cameraOn = useCameraStore((s) => s.on)
  return { sharing, watching, cameraOn }
}
