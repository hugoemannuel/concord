import { ApiError } from '../../../shared/api/client'

// Endereços do painel do time: /admin/<aba>; a conta e o servidor abertos
// ficam na busca (?conta=, ?servidor=) para dar para mandar o link.

export const ADMIN_PATH = '/admin'

export const adminTabPath = (id: string): string => `${ADMIN_PATH}/${id}`

export const userLink = (id: string): string =>
  `${adminTabPath('usuarios')}?${new URLSearchParams({ conta: id })}`

export const serverLink = (id: string): string =>
  `${adminTabPath('servidores')}?${new URLSearchParams({ servidor: id })}`

/** Ids do DOM que ligam a barra de abas ao painel (aria-controls, aria-labelledby). */
export const ADMIN_PANEL_ID = 'admin-panel'
export const adminTabId = (id: string): string => `admin-tab-${id}`

export function findAdminTab<T extends { id: string }>(
  tabs: T[],
  id: string | undefined
): T | undefined {
  return tabs.find((t) => t.id === id)
}

/**
 * Por que o portão do painel não abriu: 404/403 = não é do time (a tela não
 * revela que o painel existe); o resto dá para tentar de novo.
 */
export function accessFailure(err: unknown): 'not-found' | 'error' {
  const denied = err instanceof ApiError && (err.status === 404 || err.status === 403)
  return denied ? 'not-found' : 'error'
}
