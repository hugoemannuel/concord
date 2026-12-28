import type { Server } from '../api/servers'
import type { ServerRailView } from './serverRailView'

type Suspendable = Pick<Server, 'id' | 'suspended_at'>

/** Suspenso pela equipe da Salinha: ninguém lê, escreve nem entra na voz dele até ser reativado (ADR 0154). */
export const isSuspended = (server: Pick<Server, 'suspended_at'> | undefined): boolean => Boolean(server?.suspended_at)

/** Quem foi suspenso e quem foi reativado entre duas listas. Na primeira leitura, o que já vem suspenso conta. */
export function suspensionChanges(before: Suspendable[], now: Suspendable[]): { suspended: string[]; reactivated: string[] } {
  const was = new Set(before.filter(isSuspended).map((s) => s.id))
  return {
    suspended: now.filter((s) => isSuspended(s) && !was.has(s.id)).map((s) => s.id),
    reactivated: now.filter((s) => !isSuspended(s) && was.has(s.id)).map((s) => s.id)
  }
}

/** O ícone do suspenso no trilho: apagado (menos aberto) e sem não lida, voz nem pedidos. */
export const suspendedRailView = (isActive: boolean): ServerRailView => ({ dimmed: !isActive, badge: 0, voice: null, requests: 0 })
