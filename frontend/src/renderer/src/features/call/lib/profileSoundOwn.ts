import { API_BASE_URL } from '../../../shared/lib/config'
import { useAuthStore } from '../../auth/store/authStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { isRoomCall } from './callKind'
import type { ProfileSoundKind } from './profileSound'
import { playProfileSound } from './profileSoundListener'
import { playProfileClip } from './profileSoundPlayer'
import { playSound, type SoundName } from './sounds'

/** Os sons que eu mesmo ouço (a minha live não toca som para mim). */
type OwnSoundKind = Exclude<ProfileSoundKind, 'live'>

/** O som padrão de quem entra ou sai ("eu entrei", "eu saí"). */
const OWN_DEFAULT: Record<OwnSoundKind, SoundName> = { entrance: 'join', exit: 'leave' }

/**
 * Eu entrei ou saí de uma call de canal ou de grupo: toco o meu som (o salvo no perfil)
 * no lugar do som padrão. Mesmas regras de quem ouve os outros: ensurdecido ou sem som
 * (ou se falhar), toca o padrão. Não passa pelo WS: o evento da minha entrada
 * é ignorado pelo ouvinte, e o perfil já tem a URL.
 */
function playOwnSound(kind: OwnSoundKind, deafened: boolean): Promise<void> {
  return playProfileSound(
    kind,
    useAuthStore.getState().user ?? { id: '' },
    {
      isMuted: () => false,
      volume: () => useSoundboardStore.getState().volume,
      apiBase: API_BASE_URL,
      playClip: playProfileClip,
      playDefault: () => playSound(OWN_DEFAULT[kind])
    },
    deafened
  )
}

/** Eu entrei numa call de canal ou de grupo: o meu som de entrada ou o "join". */
export function playOwnJoinSound(deafened: boolean): Promise<void> {
  return playOwnSound('entrance', deafened)
}

/**
 * Eu saí da call: em canal ou grupo, o meu som de saída ou o "leave"; na DM, o "leave"
 * de sempre (lá também não há som de entrada).
 */
export function playOwnLeaveSound(callType: string | null, deafened: boolean): Promise<void> {
  if (!isRoomCall(callType)) {
    playSound('leave')
    return Promise.resolve()
  }
  return playOwnSound('exit', deafened)
}
