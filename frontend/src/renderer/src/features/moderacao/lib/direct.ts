import type { DirectStatus } from '../api/direct'
import { when } from './history'

/** Prazos da suspensão direta, em minutos (os mesmos que o servidor aceita). */
export const DIRECT_DURATIONS = [
  { value: 10, label: '10 min' },
  { value: 60, label: '1 hora' },
  { value: 24 * 60, label: '1 dia' },
  { value: 7 * 24 * 60, label: '7 dias' },
  { value: 30 * 24 * 60, label: '30 dias' }
]

export const DIRECT_DEFAULT_MINUTES = 60

const BLOCKED: Record<string, string> = {
  protected_account: 'Conta do time ou de bot não pode ser punida.',
  moderator_account: 'Só o time pode agir sobre outro moderador global.',
  team_punishment: 'Esta conta foi punida pelo time. Só o time pode mudar.',
  own_account: 'Você não pode fazer isso na sua própria conta.'
}

/** Por que não dá para agir; null = dá. */
export function blockedText(status: DirectStatus): string | null {
  if (!status.blocked) return null
  return BLOCKED[status.blocked] ?? 'Você não pode agir sobre esta conta.'
}

/** A punição valendo em uma frase; null = conta ativa. */
export function punishedText({ suspended, punishment }: DirectStatus): string | null {
  if (!suspended) return null
  if (punishment?.kind === 'banimento') return 'Conta banida.'
  return punishment?.ends_at ? `Conta suspensa até ${when(punishment.ends_at)}.` : 'Conta suspensa até o time liberar.'
}
