import { useSyncExternalStore, type ReactNode } from 'react'
import { router } from '../../../app/router'

const subscribe = (notify: () => void): (() => void) => router.subscribe(notify)
const authorizing = (): boolean => router.state.location.pathname === '/autorizar'

/**
 * Anúncios, novidades e festas esperam a pessoa responder a um pedido de
 * programa: nada pode cobrir quem pede e o que ele vai poder fazer.
 */
export default function QuietWhileAuthorizing({
  children
}: {
  children: ReactNode
}): React.JSX.Element | null {
  return useSyncExternalStore(subscribe, authorizing, authorizing) ? null : <>{children}</>
}
