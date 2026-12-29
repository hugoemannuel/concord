import type { AdminMatchRow } from '../api/adminSalinhas'

export const MAX_MODERATION_REASON = 200

export function matchStatusLabel(status: AdminMatchRow['status']): string {
  switch (status) {
    case 'open':
      return 'Aberta'
    case 'cancelled':
      return 'Cancelada'
    case 'ended':
      return 'Encerrada'
  }
}

export function matchKindLabel(kind: AdminMatchRow['kind']): string {
  return kind === 'duelo' ? 'Duelo' : 'Vagas'
}

export function matchServersText(row: Pick<AdminMatchRow, 'kind' | 'server' | 'challenger'>): string {
  if (row.kind === 'duelo' && row.challenger) {
    return `${row.server.name} vs ${row.challenger.name}`
  }
  return row.server.name
}

export function matchSlotSummary(
  row: Pick<AdminMatchRow, 'kind' | 'team_size' | 'seats_taken' | 'seats_placeholder'>
): string {
  const occupied = row.seats_taken + row.seats_placeholder
  const total = row.kind === 'duelo' ? row.team_size * 2 : row.team_size
  return `${occupied}/${total}`
}

export function validateModerationReason(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return 'Informe o motivo da moderação.'
  if ([...trimmed].length > MAX_MODERATION_REASON) {
    return `O motivo pode ter até ${MAX_MODERATION_REASON} caracteres.`
  }
  return null
}

export function formatMatchDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
