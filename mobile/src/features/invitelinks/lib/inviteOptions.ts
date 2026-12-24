// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/lib/inviteOptions.ts): mantenha os dois iguais.
// Validade e limite de usos de um convite: as opções (as mesmas que o servidor
// aceita, backend/internal/invitelink/model.go) e como cada convite aparece. Puro.

import type { InviteLink } from '../api/inviteLinks'

export const EXPIRY_OPTIONS = [
  { value: 1800, label: '30 minutos' },
  { value: 3600, label: '1 hora' },
  { value: 21600, label: '6 horas' },
  { value: 43200, label: '12 horas' },
  { value: 86400, label: '1 dia' },
  { value: 604800, label: '7 dias' },
  { value: 0, label: 'Nunca' }
] as const

export const USES_OPTIONS = [
  { value: 0, label: 'Sem limite' },
  { value: 1, label: '1 uso' },
  { value: 5, label: '5 usos' },
  { value: 10, label: '10 usos' },
  { value: 25, label: '25 usos' },
  { value: 50, label: '50 usos' },
  { value: 100, label: '100 usos' }
] as const

export const DEFAULT_INVITE_OPTIONS = { expires_in: 86400, max_uses: 0 }

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** "Vence em 23 h", "Não vence", "Venceu". */
export function expiryLabel(expiresAt: string | null, now: number): string {
  if (!expiresAt) return 'Não vence'
  const left = new Date(expiresAt).getTime() - now
  if (left <= 0) return 'Venceu'
  if (left < HOUR) return `Vence em ${Math.max(1, Math.round(left / MINUTE))} min`
  if (left < DAY) return `Vence em ${Math.round(left / HOUR)} h`
  return `Vence em ${plural(Math.round(left / DAY), 'dia', 'dias')}`
}

/** "3 de 10 usos"; sem limite, "3 usos" ou "Nenhum uso". */
export function usesLabel({ uses, max_uses }: Pick<InviteLink, 'uses' | 'max_uses'>): string {
  if (max_uses > 0) return `${uses} de ${plural(max_uses, 'uso', 'usos')}`
  return uses === 0 ? 'Nenhum uso' : plural(uses, 'uso', 'usos')
}

/** A lista que chegou do servidor mais o que foi criado enquanto ela vinha. */
export function mergeCreated(listed: InviteLink[], local: InviteLink[] | null): InviteLink[] {
  const ids = new Set(listed.map((l) => l.id))
  return [...(local ?? []).filter((l) => !ids.has(l.id)), ...listed]
}

/** O que ainda vale (a lista fica aberta e um convite pode vencer nela). */
export function stillActive(links: InviteLink[], now: number): InviteLink[] {
  return links.filter((l) => !l.expires_at || new Date(l.expires_at).getTime() > now)
}
