import { API_BASE_URL } from '../../../shared/lib/config'
import { usePendingLinkStore } from '../store/pendingLinkStore'
import { incomingLink } from './incomingLink'

interface SystemPathOptions {
  /** O link abriu o app (e não chegou com ele já aberto). */
  initial: boolean
  /** No desenvolvimento qualquer salinha://<tela> abre, para testar. */
  dev?: boolean
}

const FROM_OUTSIDE = /^(salinha|https?):\/\//i

/**
 * O que o app abre quando o sistema entrega um link: a tela, "/" (partida a frio sem nada a abrir) ou null (fica
 * onde está). O que precisa da conta espera em pendingLinkStore: na partida a frio a sessão ainda está carregando,
 * e sem conta a pessoa entra primeiro.
 */
export function routeSystemPath(raw: string, { initial, dev = __DEV__ }: SystemPathOptions): string | null {
  // Caminho interno ou o endereço do Expo de desenvolvimento (exp+salinha://): não é link nosso.
  if (!FROM_OUTSIDE.test(raw)) return raw
  const link = incomingLink(raw, API_BASE_URL)
  if (link && !link.needsAccount) return link.path
  if (link) usePendingLinkStore.getState().set(link.path)
  else if (dev) return raw
  return initial ? '/' : null
}
