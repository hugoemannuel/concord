// Cópia do desktop (frontend/src/renderer/src/features/reports/lib/reportMeta.ts): mantenha os dois iguais (só o
// selo difere: aqui é um tom do kit em vez de classes).
import { ApiError } from '../../../shared/api/client'
import type { Tone } from '../../team/components/kit/Blocks'
import type { ReportDestination, ReportItem, ReportStatus } from '../api/reports'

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

/** Aparência do servidor (o botão do "Perfil do servidor"). A conduta usa os motivos de mensagem. */
export const SERVER_LOOK_CATEGORIES: ReportCategoryOption[] = [
  { id: 'server_icon', label: 'Imagem inapropriada' },
  { id: 'server_banner', label: 'Capa inapropriada' },
  { id: 'server_name', label: 'Nome inapropriado' },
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

export interface ServerReportTarget {
  kind: 'server'
  /** conduct: o que acontece no servidor; look: a imagem, a capa ou o nome dele. */
  focus: 'conduct' | 'look'
  serverId: string
  name: string
  iconUrl?: string | null
}

export type ReportModalTarget = MessageReportTarget | ProfileReportTarget | ServerReportTarget

/** O título da janela e os motivos de cada tipo de denúncia. */
const SUBJECTS = {
  message: { title: 'Denunciar mensagem', categories: MESSAGE_CATEGORIES },
  profile: { title: 'Denunciar perfil', categories: PROFILE_CATEGORIES },
  conduct: { title: 'Denunciar servidor', categories: MESSAGE_CATEGORIES },
  look: { title: 'Denunciar imagem, capa ou nome', categories: SERVER_LOOK_CATEGORIES }
}

const subjectOf = (target: ReportModalTarget): (typeof SUBJECTS)[keyof typeof SUBJECTS] =>
  SUBJECTS[target.kind === 'server' ? target.focus : target.kind]

export const reportTitle = (target: ReportModalTarget): string => subjectOf(target).title

export const categoriesForTarget = (target: ReportModalTarget): ReportCategoryOption[] => subjectOf(target).categories

interface ReportBadge {
  label: string
  tone: Tone
}

const STATUS_BADGE: Record<ReportStatus, ReportBadge> = {
  open: { label: 'Em aberto', tone: 'warning' },
  resolved: { label: 'Resolvida', tone: 'good' },
  dismissed: { label: 'Arquivada', tone: 'neutral' }
}

const NOTICE_BADGE: Record<NonNullable<ReportItem['notice_state']>, ReportBadge> = {
  waiting: { label: 'Aguardando resposta', tone: 'neutral' },
  replied: { label: 'Explicação recebida', tone: 'warning' },
  expired: { label: 'Prazo vencido', tone: 'danger' }
}

const PUNISHMENT_BADGE: Record<NonNullable<ReportItem['punishment']>, ReportBadge> = {
  suspensao: { label: 'Conta suspensa', tone: 'danger' },
  banimento: { label: 'Conta banida', tone: 'danger' }
}

/** O selo da denúncia: a punição valendo, o aviso em andamento ou o status. */
export function reportBadge(report: Pick<ReportItem, 'status' | 'notice_state' | 'punishment'>): ReportBadge {
  if (report.punishment) return PUNISHMENT_BADGE[report.punishment]
  if (report.status === 'open' && report.notice_state) return NOTICE_BADGE[report.notice_state]
  return STATUS_BADGE[report.status]
}

const SENSITIVE_CATEGORIES = new Set(['explicit_avatar', 'explicit_content', 'server_icon', 'server_banner'])

const ALL_CATEGORIES = [...MESSAGE_CATEGORIES, ...PROFILE_CATEGORIES, ...SERVER_LOOK_CATEGORIES]

export function categoryLabel(category: string): string {
  return ALL_CATEGORIES.find((c) => c.id === category)?.label ?? category
}

export function isSensitiveCategory(category: string): boolean {
  return SENSITIVE_CATEGORIES.has(category)
}

/** O servidor denunciado nunca recebe a própria denúncia: ela vai só para a Salinha. */
export function destinationsForTarget(target: ReportModalTarget): ReportDestination[] {
  if (target.kind === 'server' || !target.serverId) return ['salinha']
  return target.kind === 'message' ? ['server', 'salinha'] : ['salinha', 'server']
}

/** O aviso de para onde vai a denúncia que só tem um destino. */
export function destinationNote(target: ReportModalTarget): string {
  return target.kind === 'server'
    ? 'Esta denúncia vai só para a equipe da Salinha. Quem administra o servidor não vê quem denunciou.'
    : 'Esta denúncia será enviada para a administração da Salinha.'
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

const ERROR_BY_CODE: Record<string, string> = {
  already_reported: 'Você já enviou uma denúncia para isso e ela está em análise.',
  own_server: 'Você não pode denunciar o seu próprio servidor.'
}

export function reportErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const known = err.code ? ERROR_BY_CODE[err.code] : undefined
    if (known) return known
    if (err.status === 429) return 'Muitas denúncias em pouco tempo. Tente novamente mais tarde.'
  }
  return 'Não foi possível enviar a denúncia.'
}
