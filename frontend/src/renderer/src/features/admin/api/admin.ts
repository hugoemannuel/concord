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
  /** Moderador global (ausente em servidor antigo). */
  moderator?: boolean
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

export interface UserProfileSummary {
  has_avatar: boolean
  has_banner: boolean
  bio: string
  status_text: string
  /** O nome da música da nota ('' = sem música). */
  note_music?: string
  typing_phrase: string
}

export type ProfileCleanItem = 'avatar' | 'banner' | 'bio' | 'nota' | 'digitando'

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
  /** Moderador global (ausente em servidor antigo). */
  moderator?: boolean
  online: boolean
  servers: UserServer[] | null
  servers_total: number
  badges: UserBadge[] | null
  last_device: DeviceAccess | null
  /** Resumo do perfil global (ausente em servidor antigo). */
  profile?: UserProfileSummary
}

export interface ServerProfileSummary {
  has_icon: boolean
  description: string
  has_banner: boolean
  has_strip: boolean
  tag_name: string
}

export type ServerCleanItem = 'icone' | 'descricao' | 'banner' | 'faixa' | 'tag'

export interface ServerRow {
  id: string
  name: string
  icon_url: string
  owner: Person
  members: number
  level: number | null
  created_at: string
  official?: boolean
  suspended_at?: string | null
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
  is_bot?: boolean
}

export interface ServerDetail extends ServerRow {
  channels: ServerChannel[] | null
  members_list: ServerMember[] | null
  invites_pending: number
  has_invite_link: boolean
  suspended_reason?: string
  active_invite_links?: number
  has_invite_name?: boolean
  profile?: ServerProfileSummary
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

export interface ChangeUsernameBody {
  username: string
  motivo?: string
}

export interface ChangeDisplayNameBody {
  display_name: string
  motivo?: string
}

export interface ChangeEmailBody {
  email: string
  verificado: boolean
  encerrar_sessoes: boolean
  motivo?: string
}

export interface CleanProfileBody {
  itens: ProfileCleanItem[]
  motivo?: string
}

export interface SuspendServerBody {
  motivo: string
}

export interface DeleteServerBody {
  confirmacao: string
  motivo?: string
}

export interface RenameServerBody {
  nome: string
  motivo?: string
}

export interface CleanServerBody {
  itens: ServerCleanItem[]
  motivo?: string
}

export interface TransferServerOwnerBody {
  novo_dono_id: string
  motivo?: string
}

export interface RevokeServerInvitesBody {
  motivo?: string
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

export function changeUserUsername(id: string, body: ChangeUsernameBody): Promise<ActionResult> {
  return request(`${BASE}/usuarios/${encodeURIComponent(id)}/username`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
}

export function changeUserDisplayName(
  id: string,
  body: ChangeDisplayNameBody
): Promise<ActionResult> {
  return request(`${BASE}/usuarios/${encodeURIComponent(id)}/nome`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
}

export function changeUserEmail(id: string, body: ChangeEmailBody): Promise<ActionResult> {
  return request(`${BASE}/usuarios/${encodeURIComponent(id)}/email`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
}

export function cleanUserProfile(id: string, body: CleanProfileBody): Promise<ActionResult> {
  return request(`${BASE}/usuarios/${encodeURIComponent(id)}/limpar-perfil`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function searchServers(q: string, page: number): Promise<ServerPage> {
  return request(searchPath(`${BASE}/servidores`, q, page))
}

export function fetchServer(id: string): Promise<ServerDetail> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}`)
}

export function suspendServer(id: string, body: SuspendServerBody): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/suspender`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function reactivateServer(id: string): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/reativar`, {
    method: 'POST',
    body: JSON.stringify({})
  })
}

export function deleteAdminServer(id: string, body: DeleteServerBody): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify(body)
  })
}

export function renameAdminServer(id: string, body: RenameServerBody): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/nome`, {
    method: 'PATCH',
    body: JSON.stringify(body)
  })
}

export function cleanAdminServer(id: string, body: CleanServerBody): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/limpar`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function transferAdminServerOwner(
  id: string,
  body: TransferServerOwnerBody
): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/transferir-posse`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function revokeAdminServerInvites(
  id: string,
  body: RevokeServerInvitesBody
): Promise<ActionResult> {
  return request(`${BASE}/servidores/${encodeURIComponent(id)}/revogar-convites`, {
    method: 'POST',
    body: JSON.stringify(body)
  })
}

export function fetchAudit(query: AuditQuery): Promise<AuditPage> {
  return request(auditPath(`${BASE}/auditoria`, query))
}

export function fetchAuditFilters(): Promise<AuditFilters> {
  return request(`${BASE}/auditoria/filtros`)
}
