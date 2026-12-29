// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/accounts.ts): mantenha os dois iguais.
import type { DeviceAccess, Person, UserBadge, UserDetail, UserRow } from '../api/admin'
import { dateLabel, relativeLabel } from './format'

// Textos das contas e servidores nas abas Usuários e Servidores.

/** O nome de alguém numa lista: o nome, ou o @. */
export function personName(p: Person): string {
  return p.display_name || `@${p.username}`
}

/** Marcadores da linha da busca de contas. */
export function userMarkers(u: UserRow): string[] {
  const markers: [boolean, string][] = [
    [u.is_bot, 'Bot'],
    [u.team, 'Time'],
    [u.suspended, 'Suspensa'],
    [!u.verified, 'E-mail por confirmar']
  ]
  return markers.filter(([on]) => on).map(([, label]) => label)
}

export function emailStatus(d: UserDetail, timeZone?: string): string {
  return d.email_verified_at
    ? `confirmado em ${dateLabel(d.email_verified_at, timeZone)}`
    : 'por confirmar'
}

export function situation(d: UserDetail, timeZone?: string): string {
  if (d.removed) return 'Apagada'
  return d.suspended_at ? `Suspensa desde ${dateLabel(d.suspended_at, timeZone)}` : 'Ativa'
}

/** "e mais N" quando a lista de servidores veio cortada. */
export function moreServers(d: UserDetail): string | null {
  const extra = d.servers_total - (d.servers?.length ?? 0)
  return extra > 0 ? `e mais ${extra}` : null
}

/** O último acesso: versão, sistema, desktop/web e quando. */
export function deviceText(dev: DeviceAccess | null, now: Date): string {
  if (!dev) return 'Sem registro nos últimos 14 dias'
  return [dev.app_version, dev.os, dev.target, relativeLabel(dev.last_seen_at, now)]
    .filter(Boolean)
    .join(' · ')
}

const CHANNEL_TYPES: Record<string, string> = { text: 'texto', voice: 'voz' }

export function channelTypeLabel(type: string): string {
  return CHANNEL_TYPES[type] ?? type
}

/** O nome que o servidor manda ("Pioneiro: Pioneiro", badge e tier); sem ele, a categoria e o nível. */
export function badgeLabel(b: UserBadge): string {
  return b.name || `${b.category} · nível ${b.tier}`
}

/** "Nível 4", ou nada se o servidor ainda não tem nível. */
export function levelLabel(level: number | null): string | null {
  return level === null ? null : `Nível ${level}`
}
