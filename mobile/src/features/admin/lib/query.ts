// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/query.ts): mantenha os dois iguais.
// Query string das buscas e da auditoria do painel do time: só o que está
// preenchido vai na URL.

/** Espera ao digitar antes de buscar (contas e servidores). */
export const SEARCH_DELAY_MS = 300

export interface AuditQuery {
  /** Id de quem do time fez. */
  actor?: string
  /** Tipo de ação ("usuario.suspender"). */
  action?: string
  /** Id da última entrada da página anterior. */
  before?: number
}

function withQuery(path: string, params: URLSearchParams): string {
  const qs = params.toString()
  return qs ? `${path}?${qs}` : path
}

/** Busca de contas ou servidores: `?q=&pagina=`. */
export function searchPath(path: string, q: string, page: number): string {
  const params = new URLSearchParams()
  const term = q.trim()
  if (term) params.set('q', term)
  params.set('pagina', String(page))
  return withQuery(path, params)
}

/** Auditoria: `?ator=&acao=&antes=`, só os filtros preenchidos. */
export function auditPath(path: string, query: AuditQuery): string {
  const params = new URLSearchParams()
  if (query.actor) params.set('ator', query.actor)
  if (query.action) params.set('acao', query.action)
  if (query.before) params.set('antes', String(query.before))
  return withQuery(path, params)
}

/** O filtro da auditoria como chave da lista paginada (recomeça quando muda). */
export function auditKey(actor: string, action: string): string {
  return JSON.stringify([actor, action])
}

/** O pedido de uma página: o filtro da chave e, da 2ª em diante, o id da última. */
export function auditPageQuery(key: string, page: number, loaded: { id: number }[]): AuditQuery {
  const [actor, action] = JSON.parse(key) as [string, string]
  return { actor, action, before: page === 1 ? undefined : loaded.at(-1)?.id }
}
