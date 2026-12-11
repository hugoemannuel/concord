import { onWsEvent } from '../../../shared/api/ws'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../store/callStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { withSound, type ProfileSoundKind } from './profileSound'
import {
  handleProfileSoundEvent,
  playProfileSound,
  type ProfileSoundEventDeps
} from './profileSoundListener'
import { playProfileClip } from './profileSoundPlayer'
import { playSound, type SoundName } from './sounds'

/** O som padrão que os outros ouvem ("alguém entrou", "alguém saiu", "Live começou"). */
const DEFAULT_SOUND: Record<ProfileSoundKind, SoundName> = {
  entrance: 'userJoin',
  exit: 'userLeave',
  live: 'liveStart'
}

/** As dependências de verdade (stores e áudio); o som da live também usa. */
export const profileSoundDeps: ProfileSoundEventDeps = {
  call: () => useCallStore.getState(),
  meId: () => useAuthStore.getState().user?.id,
  isMuted: (userId) => useUserAudioStore.getState().get(userId).muted,
  volume: () => useSoundboardStore.getState().volume,
  apiBase: API_BASE_URL,
  playClip: playProfileClip,
  playDefault: (kind) => playSound(DEFAULT_SOUND[kind])
}

/**
 * Liga os sons do perfil (personalizados ou padrão) nos eventos do WS.
 * Chamado uma vez na entrada do app; devolve o "desligar".
 */
export function startProfileSounds(): () => void {
  return onWsEvent((event) => void handleProfileSoundEvent(event, profileSoundDeps))
}

/** "Ouvir" nas configurações: o som salvo (ou o padrão), como os outros ouvem. */
export function previewProfileSound(kind: ProfileSoundKind, url: string | null | undefined): void {
  void playProfileSound(kind, withSound(kind, url), profileSoundDeps, false)
}
