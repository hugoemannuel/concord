// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/lib/inviteName.ts): mantenha os dois iguais.
// Regras do link próprio no formulário: o que se digita vira o formato do link, e
// o que a tela diz do nome. Quem decide de verdade é o servidor
// (backend/internal/invitelink/name.go). Puro.

import type { InviteName, InviteNameCheck } from '../api/inviteLinks'

export const MIN_INVITE_NAME = 3
export const MAX_INVITE_NAME = 25

const FORMAT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * O texto digitado no formato do link: "Turma da Bia" vira "turma-da-bia". O hífen
 * no fim fica enquanto se digita (o nome ainda não acabou).
 */
export function toInviteName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-/, '')
    .slice(0, MAX_INVITE_NAME)
}

/** Dá para perguntar ao servidor (formato e tamanho certos). */
export function isInviteName(name: string): boolean {
  return name.length <= MAX_INVITE_NAME && FORMAT.test(name) && name.replace(/-/g, '').length >= MIN_INVITE_NAME
}

export interface NameStatus {
  tone: 'muted' | 'success' | 'danger'
  text: string
  canSave: boolean
}

const REASONS: Record<NonNullable<InviteNameCheck['reason']>, string> = {
  invalid: 'Use de 3 a 25 letras, números ou hífen.',
  reserved: 'Esse nome é reservado. Escolha outro.',
  taken: 'Esse nome já está em uso.'
}

const muted = (text: string, canSave = false): NameStatus => ({ tone: 'muted', text, canSave })

/** "amanhã às 14:30" ou "hoje às 14:30". */
export function retryLabel(retryAt: string, now: number): string {
  const at = new Date(retryAt)
  const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(at)
  return `${at.toDateString() === new Date(now).toDateString() ? 'hoje' : 'amanhã'} às ${time}`
}

/**
 * O que a tela diz embaixo do campo. check: a última resposta do servidor (null
 * = ainda perguntando; 'failed' = não deu para perguntar).
 */
export function nameStatus(
  draft: string,
  saved: InviteName,
  check: InviteNameCheck | 'failed' | null,
  now: number
): NameStatus {
  if (draft === saved.name) return muted(draft ? 'Este é o link do servidor agora.' : REASONS.invalid)
  if (saved.changes_left <= 0) {
    const when = saved.retry_at ? ` Dá para trocar de novo ${retryLabel(saved.retry_at, now)}.` : ''
    return { tone: 'danger', text: `Este servidor já trocou o link vezes demais.${when}`, canSave: false }
  }
  if (!isInviteName(draft)) return muted(REASONS.invalid)
  if (check === 'failed') return muted('Não deu para conferir agora. Ao salvar, a gente confere de novo.', true)
  if (!check || check.name !== draft) return muted('Conferindo…')
  if (check.available) return { tone: 'success', text: 'Esse nome está livre.', canSave: true }
  return { tone: 'danger', text: REASONS[check.reason ?? 'taken'], canSave: false }
}
