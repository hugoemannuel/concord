import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import type { CallStateResponse } from '../api/calls'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useScreenShareStore } from '../store/screenShareStore'
import type { CallUser } from './callTypes'
import { playLiveStart } from './personSounds'
import { playSound } from './sounds/soundPlayer'

interface ScreenPayload {
  call_id: string
  user: CallUser
  active: boolean
}
interface WatchersPayload {
  call_id: string
  sharer_id: string
  watchers: CallUser[] | null
}

const lives = () => useAnnouncedLivesStore.getState()
const isMine = (callId: string): boolean => useCallSessionStore.getState().callId === callId

/** Pessoas entrando juntas na mesma transmissão viram um toque só. */
const JOIN_SOUND_GAP_MS = 1000
let lastJoinSound = 0

/** Alguém começou a assistir a uma transmissão que está aberta para mim (a minha ou uma que eu assisto): toca. */
function announceWatcher(p: WatchersPayload, meId: string | null): void {
  const { sharing, watching } = useScreenShareStore.getState()
  const mine = p.sharer_id === meId ? sharing : watching.includes(p.sharer_id)
  const before = lives().watchers[p.sharer_id] ?? []
  const arrived = (p.watchers ?? []).some((w) => w.id !== meId && !before.some((b) => b.id === w.id))
  if (!mine || !arrived || useVoiceControlsStore.getState().deafened || Date.now() - lastJoinSound < JOIN_SOUND_GAP_MS) return
  lastJoinSound = Date.now()
  playSound('liveJoin')
}

/** Alguém abriu ou encerrou uma transmissão: toca (a minha tem o som dela no botão; ensurdecido, nada). */
function announceLive({ user, active }: ScreenPayload, meId: string | null): void {
  const changed = lives().live.includes(user.id) !== active
  if (!changed || user.id === meId || useVoiceControlsStore.getState().deafened) return
  if (active) playLiveStart(user)
  else playSound('liveEnd')
}

/** O que o servidor diz das transmissões da minha chamada (`call:screen` e `call:screen_watchers`). */
export const LIVE_HANDLERS = {
  'call:screen': (p: ScreenPayload, meId: string | null): void => {
    if (!isMine(p.call_id)) return
    announceLive(p, meId)
    lives().setLive(p.user.id, p.active)
  },
  'call:screen_watchers': (p: WatchersPayload, meId: string | null): void => {
    if (!isMine(p.call_id)) return
    announceWatcher(p, meId)
    lives().setWatchers(p.sharer_id, p.watchers ?? [])
  }
}

/** As transmissões que já estavam no ar quando entrei ou enquanto o WebSocket estava fora. */
export const syncLives = (state: CallStateResponse): void => lives().replace(state.screen_sharing ?? [], state.screen_watchers ?? {})
