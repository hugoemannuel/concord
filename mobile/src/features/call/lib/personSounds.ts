import { API_BASE_URL } from '../../../shared/lib/config'
import { hasOwnChoice } from '../../appsounds/lib/choice'
import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useSoundboardStore } from '../../soundboard/store/soundboardStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { isRoomCall, type CallKind } from './callTypes'
import { playProfileClip } from './profileClipPlayer'
import { profileClip, type CallSoundUser, type ProfileSoundKind } from './profileSound'
import type { SoundName } from './sounds/soundNotes'
import { playSound } from './sounds/soundPlayer'

const OTHERS: Record<ProfileSoundKind, SoundName> = { entrance: 'userJoin', exit: 'userLeave', live: 'liveStart' }

/** O som da pessoa ou, sem ele (ou se falhar), o padrão. */
async function play(kind: ProfileSoundKind, user: CallSoundUser, fallback: SoundName, locallyMuted: boolean): Promise<void> {
  const clip = profileClip(kind, user, {
    deafened: useVoiceControlsStore.getState().deafened,
    locallyMuted,
    volume: useSoundboardStore.getState().volume,
    apiBase: API_BASE_URL
  })
  if (!clip || !(await playProfileClip(clip.src, clip.volume))) playSound(fallback)
}

/** Outra pessoa entrou ou saiu da minha chamada. */
export function playPersonSound(kind: 'entrance' | 'exit', user: CallSoundUser): void {
  void play(kind, user, OTHERS[kind], useUserAudioStore.getState().get(user.id).muted)
}

/** Outra pessoa abriu transmissão: o som dela, a não ser que eu tenha escolhido o meu para "Live começou" (ADR 0089). */
export function playLiveStart(user: CallSoundUser | undefined): void {
  if (!user || hasOwnChoice('liveStart', useAppSoundsStore.getState().settings)) return playSound('liveStart')
  void play('live', user, OTHERS.live, useUserAudioStore.getState().get(user.id).muted)
}

/** Eu entrei ou saí: o meu som no canal e no grupo; na DM, o de sempre. */
export function playOwnSound(kind: 'entrance' | 'exit', callKind: CallKind | null): void {
  const fallback = kind === 'entrance' ? 'join' : 'leave'
  const me = useAuthStore.getState().user
  if (!me || !isRoomCall(callKind)) return playSound(fallback)
  void play(kind, me, fallback, false)
}
