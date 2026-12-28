import { goBack, type BackRouter } from '../../../shared/lib/goBack'
import { parseInviteInput } from './inviteLink'
import { useSelectedServerStore } from '../store/selectedServerStore'

interface InviteRouter extends BackRouter {
  dismissTo: (href: '/') => void
}

/** O que a rota /convite/<código> passa à tela: o código normalizado, abrir o servidor e fechar. */
export function inviteRouteProps(raw: string | undefined, router: InviteRouter) {
  const text = raw ?? ''
  return {
    code: parseInviteInput(text) ?? text,
    onOpen: (serverId: string): void => {
      useSelectedServerStore.getState().select(serverId)
      router.dismissTo('/')
    },
    onClose: (): void => goBack(router)
  }
}
