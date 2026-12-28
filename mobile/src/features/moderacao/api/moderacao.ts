// Cópia adaptada do desktop (frontend/src/renderer/src/features/moderacao/api/moderacao.ts): só o lado do time
// (o aviso como a pessoa o recebe fica em notices.ts).
import { request } from '../../../shared/api/client'
import type { Punishment } from '../../auth/lib/punishment'

export type ProfileItem = 'avatar' | 'banner' | 'nota' | 'digitando' | 'bio'
export type RuleId = 'violencia' | 'odio' | 'explicito' | 'outro'
export type ServerAction = 'manter' | 'passar' | 'apagar'

export interface CaseEvent {
  id: number
  kind: string
  actor_name: string | null
  detail: Record<string, unknown> | null
  created_at: string
  /** Só nos avisos: a pessoa já viu? Sem `seen_at`, só se sabe que ela leu a DM. */
  seen?: boolean | null
  seen_at?: string | null
}

export interface OwnerCandidate {
  id: string
  name: string
  admin: boolean
}

export interface OwnedServer {
  id: string
  name: string
  members: number
  candidates: OwnerCandidate[]
}

export interface ReportCase {
  events: CaseEvent[]
  punishment: Punishment | null
  servers: OwnedServer[]
  /** Conta do time ou de bot: não dá para punir por aqui. */
  protected: boolean
}

export interface NoticeInput {
  rule: RuleId
  items: ProfileItem[]
  days: number
  text: string
}

export interface ServerChoice {
  server_id: string
  action: ServerAction
  new_owner_id: string
}

export interface BanInput {
  reason: string
  servers: ServerChoice[]
  confirm_delete: boolean
}

const team = (reportId: string, action: string): string => `/salinha/reports/${reportId}/${action}`
const post = (reportId: string, action: string, body: unknown = {}): Promise<void> =>
  request<void>(team(reportId, action), { method: 'POST', body: JSON.stringify(body) })

export const fetchCase = (reportId: string): Promise<ReportCase> => request<ReportCase>(team(reportId, 'case'))
export const sendNotice = (reportId: string, input: NoticeInput): Promise<void> => post(reportId, 'notices', input)
export const cleanProfile = (reportId: string, items: ProfileItem[]): Promise<void> => post(reportId, 'clean', { items })
export const suspendAccount = (reportId: string, days: number, reason: string): Promise<void> => post(reportId, 'suspend', { days, reason })
export const banAccount = (reportId: string, input: BanInput): Promise<void> => post(reportId, 'ban', input)
export const reactivateAccount = (reportId: string): Promise<void> => post(reportId, 'reactivate')
export const reopenReport = (reportId: string): Promise<void> => post(reportId, 'reopen')
