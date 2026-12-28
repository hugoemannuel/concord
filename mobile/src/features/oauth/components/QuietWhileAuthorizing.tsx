import { usePathname } from 'expo-router'
import type { ReactNode } from 'react'
import { AUTHORIZE_PATH } from '../lib/authorizeRequest'

/**
 * Anúncios, novidades e festas esperam a pessoa responder a um pedido de programa: nada pode cobrir quem pede e o
 * que ele vai poder fazer.
 */
export function QuietWhileAuthorizing({ children }: { children: ReactNode }) {
  return usePathname() === AUTHORIZE_PATH ? null : <>{children}</>
}
