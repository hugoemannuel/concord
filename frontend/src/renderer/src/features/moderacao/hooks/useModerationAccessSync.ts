import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useModerationAccessStore } from '../store/moderationAccessStore'

const ACCESS_EVENT = 'moderation:access'

/** Pergunta o acesso a cada (re)conexão e quando o time dá ou tira o papel com o app aberto. */
export function useModerationAccessSync(logged: boolean): void {
  const connected = useConnectionStore((s) => s.ws.phase === 'open')

  useEffect(() => {
    if (!logged) {
      useModerationAccessStore.getState().reset()
      return
    }
    return onWsEvent((e) => {
      if (e.type === ACCESS_EVENT) void useModerationAccessStore.getState().load()
    })
  }, [logged])

  useEffect(() => {
    if (logged && connected) void useModerationAccessStore.getState().load()
  }, [logged, connected])
}
