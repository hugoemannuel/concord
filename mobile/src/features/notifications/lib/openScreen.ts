import type { NotificationRoute } from './notificationRoute'

interface ScreenRoute {
  name: string
  params?: object
  state?: ScreenStack
}

/** O que interessa do estado da navegação: as telas empilhadas, a da frente por último. */
export interface ScreenStack {
  key?: string
  index?: number
  routes: ScreenRoute[]
}

/** O parâmetro que diz qual conversa é: a mesma rota com outro valor é outra tela. */
const ROOM_PARAM: Record<string, string> = {
  '/dm/[conversationId]': 'conversationId',
  '/canal/[channelId]': 'channelId',
  '/topico/[topicId]': 'topicId'
}

const bare = (name: string): string => name.replace(/^\/|\/index$/g, '')

function isSame(screen: ScreenRoute, route: NotificationRoute): boolean {
  if (bare(screen.name) !== bare(route.pathname)) return false
  const param = ROOM_PARAM[route.pathname]
  return !param || (screen.params as Record<string, unknown> | undefined)?.[param] === route.params?.[param]
}

/** A tela já está aberta? `above`: quantas há por cima dela, na pilha `stackKey`. null = não está. */
export function findOpenScreen(stack: ScreenStack | undefined, route: NotificationRoute): { above: number; stackKey?: string } | null {
  if (!stack) return null
  const at = stack.routes.findLastIndex((screen) => isSame(screen, route))
  if (at >= 0) return { above: stack.routes.length - 1 - at, stackKey: stack.key }
  return findOpenScreen(stack.routes[stack.index ?? stack.routes.length - 1]?.state, route)
}

export interface OpenScreenDeps {
  stack: () => ScreenStack | undefined
  push: (route: NotificationRoute) => void
  replace: (route: NotificationRoute) => void
  /** Fecha `count` telas da pilha: volta para a que já estava aberta. */
  pop: (count: number, stackKey?: string) => void
}

/** Abre a tela do aviso sem empilhar a mesma conversa: se ela já está aberta, volta para ela. */
export function openOnce(route: NotificationRoute, { stack, push, replace, pop }: OpenScreenDeps): void {
  const open = findOpenScreen(stack(), route)
  if (!open) return push(route)
  if (open.above > 0) return pop(open.above, open.stackKey)
  // Amigos ou Agenda na frente, mas talvez em outra aba: o aviso pede a dele.
  if (!ROOM_PARAM[route.pathname]) replace(route)
}
