import type { CallStateResponse } from '../api/calls'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallSessionStore } from '../store/callSessionStore'
import type { CallUser } from './callTypes'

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

/** O que o servidor diz das transmissões da minha chamada (`call:screen` e `call:screen_watchers`). */
export const LIVE_HANDLERS = {
  'call:screen': (p: ScreenPayload): void => {
    if (isMine(p.call_id)) lives().setLive(p.user.id, p.active)
  },
  'call:screen_watchers': (p: WatchersPayload): void => {
    if (isMine(p.call_id)) lives().setWatchers(p.sharer_id, p.watchers ?? [])
  }
}

/** As transmissões que já estavam no ar quando entrei ou enquanto o WebSocket estava fora. */
export const syncLives = (state: CallStateResponse): void => lives().replace(state.screen_sharing ?? [], state.screen_watchers ?? {})
