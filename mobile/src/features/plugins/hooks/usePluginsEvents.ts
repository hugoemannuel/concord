import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { startPluginsEvents } from '../lib/pluginsEventsStart'
import { usePluginsStore } from '../store/pluginsStore'

/** Com a sessão aberta: a lista do servidor escolhido já vem carregada, e as que estão na tela seguem em dia. */
export function usePluginsEvents(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const serverId = useSelectedServerStore((s) => s.serverId)
  useEffect(() => (signedIn ? startPluginsEvents() : undefined), [signedIn])
  useEffect(() => {
    if (signedIn && serverId) usePluginsStore.getState().load(serverId).catch(() => undefined)
  }, [signedIn, serverId])
}
