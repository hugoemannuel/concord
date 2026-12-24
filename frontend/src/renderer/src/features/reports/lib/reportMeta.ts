import { ApiError } from '../../../shared/api/client'
import type { ReportDestination, ReportItem, ReportStatus, ReportTargetType } from '../api/reports'

export const REPORT_MAX_DETAILS = 500

export interface ReportCategoryOption {
  id: string
  label: string
}

export const MESSAGE_CATEGORIES: ReportCategoryOption[] = [
  { id: 'harassment', label: 'Assédio ou ofensas' },
  { id: 'hate_speech', label: 'Discurso de ódio' },
  { id: 'explicit_content', label: 'Conteúdo explícito ou gore' },
  { id: 'spam_scam', label: 'Spam, golpe ou link suspeito' },
  { id: 'illegal_danger', label: 'Conteúdo ilegal ou ameaça' },
  { id: 'other', label: 'Outro motivo' }
]

export const PROFILE_CATEGORIES: ReportCategoryOption[] = [
  { id: 'explicit_avatar', label: 'Avatar ou banner explícito / gore' },
  { id: 'suspicious_links', label: 'Links suspeitos ou golpe' },
  { id: 'inappropriate_info', label: 'Nome, bio ou informações inapropriadas' },
  { id: 'impersonation', label: 'Falsa identidade' },
  { id: 'other', label: 'Outro motivo' }
]

export const DESTINATION_META: Record<ReportDestination, { label: string; description: string }> = {
  server: {
    label: 'Administradores do servidor',
    description: 'Envia para os administradores deste servidor analisarem.'
  },
  salinha: {
    label: 'Administração da Salinha',
    description: 'Envia diretamente para a equipe da Salinha.'
  }
}

export interface MessageReportTarget {
  kind: 'message'
  messageId: string
  authorId: string
  authorName: string
  preview?: string
  serverId?: string
}

export interface ProfileReportTarget {
  kind: 'profile'
  userId: string
  displayName: string
  username?: string
  avatarUrl?: string | null
  serverId?: string
}

export type ReportModalTarget = MessageReportTarget | ProfileReportTarget

interface ReportBadge {
  label: string
  badge: string
}

const NEUTRAL = 'bg-fg/10 text-muted'
const ATTENTION = 'bg-warning/15 text-warning'
const DANGER = 'bg-danger/15 text-danger'

const STATUS_BADGE: Record<ReportStatus, ReportBadge> = {
  open: { label: 'Em aberto', badge: ATTENTION },
  resolved: { label: 'Resolvida', badge: 'bg-success/15 text-success' },
  dismissed: { label: 'Arquivada', badge: NEUTRAL }
}

const NOTICE_BADGE: Record<NonNullable<ReportItem['notice_state']>, ReportBadge> = {
  waiting: { label: 'Aguardando resposta', badge: NEUTRAL },
  replied: { label: 'Explicação recebida', badge: ATTENTION },
  expired: { label: 'Prazo vencido', badge: DANGER }
}

const PUNISHMENT_BADGE: Record<NonNullable<ReportItem['punishment']>, ReportBadge> = {
  suspensao: { label: 'Conta suspensa', badge: DANGER },
  banimento: { label: 'Conta banida', badge: DANGER }
}

/** O selo da denúncia: a punição valendo, o aviso em andamento ou o status. */
export function reportBadge(report: ReportItem): ReportBadge {
  if (report.punishment) return PUNISHMENT_BADGE[report.punishment]
  if (report.status === 'open' && report.notice_state) return NOTICE_BADGE[report.notice_state]
  return STATUS_BADGE[report.status]
}

const SENSITIVE_CATEGORIES = new Set(['explicit_avatar', 'explicit_content'])

export function categoriesForTarget(type: ReportTargetType): ReportCategoryOption[] {
  return type === 'message' ? MESSAGE_CATEGORIES : PROFILE_CATEGORIES
}

export function categoryLabel(category: string): string {
  return (
    MESSAGE_CATEGORIES.find((c) => c.id === category)?.label ??
    PROFILE_CATEGORIES.find((c) => c.id === category)?.label ??
    category
  )
}

export function isSensitiveCategory(category: string): boolean {
  return SENSITIVE_CATEGORIES.has(category)
}

export function destinationsForTarget(target: ReportModalTarget): ReportDestination[] {
  if (!target.serverId) return ['salinha']
  return target.kind === 'message' ? ['server', 'salinha'] : ['salinha', 'server']
}

export function validateReportForm(input: { category: string; details: string }): string | null {
  const trimmed = input.details.trim()
  if (input.category === 'other' && !trimmed) {
    return 'Explique o motivo da denúncia'
  }
  if (trimmed.length > REPORT_MAX_DETAILS) {
    return `Detalhes adicionais devem ter no máximo ${REPORT_MAX_DETAILS} caracteres.`
  }
  return null
}

export function reportErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'already_reported') {
      return 'Você já enviou uma denúncia para isso e ela está em análise.'
    }
    if (err.status === 429) {
      return 'Muitas denúncias em pouco tempo. Tente novamente mais tarde.'
    }
  }
  return 'Não foi possível enviar a denúncia.'
}
