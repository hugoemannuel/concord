// Cópia do desktop (frontend/src/renderer/src/features/reports/api/reports.ts): mantenha os dois iguais.
import type { NoteMusic } from '../../noteMusic/lib/noteMusic'
import { request } from '../../../shared/api/client'

export type ReportTargetType = 'message' | 'profile' | 'server'
export type ReportDestination = 'server' | 'salinha'
export type ReportStatus = 'open' | 'resolved' | 'dismissed'
/** Os filtros da fila: "waiting" é a aberta em que a pessoa foi avisada e ainda tem prazo. */
export type ReportStatusFilter = ReportStatus | 'waiting'

export interface AttachmentSnapshot {
  id: string
  kind: string
  content_type: string
  filename: string
  size_bytes: number
}

export interface MessageSnapshot {
  content: string
  attachments?: AttachmentSnapshot[]
  gif_url?: string | null
  sticker_name?: string | null
  poll_question?: string | null
  forwarded?: boolean
  author_id: string
  author_name: string
  author_username: string
  author_avatar_url?: string | null
  channel_id?: string | null
  channel_name?: string | null
  server_id?: string | null
  server_name?: string | null
  conversation_id?: string | null
  created_at: string
}

export interface ServerProfileSnapshot {
  server_id: string
  server_name?: string
  nickname?: string | null
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns?: string | null
  bio?: string | null
  status_text?: string | null
  note_music?: NoteMusic
  links?: string[]
}

export interface ProfileSnapshot {
  user_id: string
  username: string
  display_name: string
  avatar_url?: string | null
  banner_url?: string | null
  banner_color?: string | null
  pronouns?: string
  bio?: string
  status_text?: string
  note_music?: NoteMusic
  /** A frase do "digitando" personalizado. */
  typing_text?: string
  links?: string[]
  server_profile?: ServerProfileSnapshot
}

/** O servidor como quem denunciou o via na hora (ADR 0147). */
export interface ServerSnapshot {
  server_id: string
  name: string
  icon_url?: string | null
  banner_url?: string | null
  /** A faixa e o fundo: só quando quem denunciou é membro. */
  strip_url?: string | null
  theme_url?: string | null
  description?: string
  tag?: string
  traits?: string[]
  games?: string[]
  member_count?: number
  created_at?: string | null
  /** Perfil privado visto pelo rank: só o nome e a imagem estavam à vista. */
  limited?: boolean
}

export interface ReportSnapshot {
  message?: MessageSnapshot
  profile?: ProfileSnapshot
  server?: ServerSnapshot
}

export interface ReportItem {
  id: string
  target_type: ReportTargetType
  destination: ReportDestination
  status: ReportStatus
  category: string
  details: string
  reporter_id: string
  reporter_username?: string
  reporter_name?: string
  reported_user_id?: string | null
  reported_username?: string | null
  reported_name?: string | null
  server_id?: string | null
  server_name?: string | null
  channel_id?: string | null
  channel_name?: string | null
  conversation_id?: string | null
  message_id?: string | null
  evidence_snapshot: ReportSnapshot
  resolution_note: string
  resolved_by?: string | null
  resolver_name?: string | null
  resolved_at?: string | null
  /** O aviso do time à pessoa (ADR 0132). */
  notice_state?: 'waiting' | 'replied' | 'expired'
  /** A punição valendo que nasceu desta denúncia. */
  punishment?: 'suspensao' | 'banimento'
  has_history?: boolean
  created_at: string
}

export interface CreateReportInput {
  target_type: ReportTargetType
  destination: ReportDestination
  category: string
  details: string
  message_id?: string
  reported_user_id?: string
  server_id?: string
}

export interface ReportFilter {
  status?: ReportStatusFilter
  target_type?: ReportTargetType
  limit?: number
}

export interface SalinhaReportsSummary {
  can_manage: boolean
  open_count: number
}

export function filterQuery(filter?: ReportFilter): string {
  if (!filter) return ''
  const pairs: [string, string | number | undefined][] = [
    ['status', filter.status],
    ['target_type', filter.target_type],
    ['limit', filter.limit]
  ]
  const params = new URLSearchParams()
  for (const [k, v] of pairs) {
    if (v) params.set(k, String(v))
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export function createReport(input: CreateReportInput): Promise<ReportItem> {
  return request<ReportItem>('/reports', {
    method: 'POST',
    body: JSON.stringify(input)
  })
}

export function fetchServerReports(serverId: string, filter?: ReportFilter): Promise<ReportItem[]> {
  return request<ReportItem[]>(`/servers/${serverId}/reports${filterQuery(filter)}`)
}

export function fetchServerReportsCount(serverId: string): Promise<{ open_count: number }> {
  return request<{ open_count: number }>(`/servers/${serverId}/reports/count`)
}

export function resolveServerReport(
  serverId: string,
  reportId: string,
  action: 'resolved' | 'dismissed',
  note: string
): Promise<ReportItem> {
  return request<ReportItem>(`/servers/${serverId}/reports/${reportId}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ action, note })
  })
}

/** A fila da equipe da Salinha (só o time tech). */
export function fetchSalinhaSummary(): Promise<SalinhaReportsSummary> {
  return request<SalinhaReportsSummary>('/salinha/reports/summary')
}

export function fetchSalinhaReports(filter?: ReportFilter): Promise<ReportItem[]> {
  return request<ReportItem[]>(`/salinha/reports${filterQuery(filter)}`)
}

export function resolveSalinhaReport(
  reportId: string,
  action: 'resolved' | 'dismissed',
  note: string
): Promise<ReportItem> {
  return request<ReportItem>(`/salinha/reports/${reportId}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ action, note })
  })
}
