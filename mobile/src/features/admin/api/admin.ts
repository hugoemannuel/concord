// Cópia do desktop (frontend/src/renderer/src/features/admin/api/admin.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import { auditPath, searchPath, type AuditQuery } from '../lib/query'
import { actionRequest, type UserActionKind } from '../lib/userActions'

// Painel do time (backend: internal/admin, ADR 0097). Quem não é do time recebe
// 404 em tudo. Os tipos espelham as tags json de internal/admin/*model.go.

/** O mínimo para mostrar alguém numa lista. */
export interface Person {
  id: string
  username: string
  display_name: string
  avatar_url: string
}

export interface Overview {
  accounts: {
    total: number
    new_24h: number
    new_7d: number
    unverified: number
    suspended: number
  }
  online_now: number
  in_call: { calls: number; people: number }
  servers: { total: number; new_24h: number; new_7d: number }
  messages_24h: number
  backend_version: string
  generated_at: string
}

export interface UserRow extends Person {
  created_at: string
  verified: boolean
  suspended: boolean
  is_bot: boolean
  team: boolean
}

export interface UserPage {
  users: UserRow[]
  has_more: boolean
}

export interface UserServer {
  id: string
  name: string
  owner: boolean
}

export interface UserBadge {
  category: string
  tier: number
  name: string
}

export interface DeviceAccess {
  app_version: string
  os: string
  target: string
  last_seen_at: string
}

export interface UserDetail extends Person {
  email: string
  email_verified_at: string | null
  created_at: string
  suspended_at: string | null
  removed: boolean
  is_bot: boolean
  /** Bot de alguém, que o time pode suspender (ausente em servidor antigo). */
  community_bot?: boolean
  team: boolean
  founder: boolean
  online: boolean
  servers: UserServer[] | null
  servers_total: number
  badges: UserBadge[] | null
  last_device: DeviceAccess | null
}

export interface ServerRow {
  id: string
  name: string
  icon_url: string
  owner: Person
  members: number
  level: number | null
  created_at: string
}

export interface ServerPage {
  servers: ServerRow[]
  has_more: boolean
}

export interface ServerChannel {
  id: string
  name: string
  type: string
}

export interface ServerMember extends Person {
  joined_at: string
}

export interface ServerDetail extends ServerRow {
  channels: ServerChannel[] | null
  members_list: ServerMember[] | null
  invites_pending: number
  has_invite_link: boolean
}

export interface AuditEntry {
  id: number
  /** Nulo: a conta de quem fez foi apagada. */
  actor: Person | null
  action: string
  target_type: string
  target_id: string
  /** O @ da conta-alvo ou o nome do servidor; vazio se não existe mais. */
  target_label: string
  detail: unknown
  created_at: string
}

export interface AuditPage {
  entries: AuditEntry[]
  has_more: boolean
}

export interface AuditFilters {
  actors: Person[]
  actions: string[]
}

export interface ActionResult {
  changed: boolean
}

const BASE = '/admin'

export function fetchAccess(): Promise<{ ok: boolean }> {
  return request(`${BASE}/acesso`)
}

export function fetchOverview(): Promise<Overview> {
  return request(`${BASE}/visao-geral`)
}

export function searchUsers(q: string, page: number): Promise<UserPage> {
  return request(searchPath(`${BASE}/usuarios`, q, page))
}

export function fetchUser(id: string): Promise<UserDetail> {
  return request(`${BASE}/usuarios/${encodeURIComponent(id)}`)
}

export function runUserAction(
  kind: UserActionKind,
  id: string,
  reason = ''
): Promise<ActionResult> {
  const req = actionRequest(kind, id, reason)
  return request(`${BASE}${req.path}`, {
    method: req.method,
    body: req.body === undefined ? undefined : JSON.stringify(req.body)
  })
}

export function searchServers(q: string, page: number): Promise<ServerPage> {
  return request(searchPath(`${BASE}/servidores`, q, page))
}

export function fetchServer(id: string): Promise<ServerDetail> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}`)
}

export function fetchAudit(query: AuditQuery): Promise<AuditPage> {
  return request(auditPath(`${BASE}/auditoria`, query))
}

export function fetchAuditFilters(): Promise<AuditFilters> {
  return request(`${BASE}/auditoria/filtros`)
}
