// A caixa do cartão (o CardInfo do desktop, profileCardView): cargos, nível de voz e desde quando. Puro.
import type { Role } from '../../servers/lib/permissions'
import { levelTier, type LevelTier } from '../../levels/lib/levels'

/** O dono do servidor aparece com a coroa, antes dos cargos (OWNER_STYLE do desktop). */
export const OWNER_COLOR = '#f59e0b'

export interface CardInfo {
  roles: Role[]
  isOwner: boolean
  level: number | null
  tier: LevelTier | null
  salinhaSince: string | null
  serverSince: string | null
}

/** "24 de out. de 2026" (como o formatMemberSince do desktop); vazio ou inválido = null. */
export function formatMemberSince(iso: string | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export interface CardInfoInput {
  level?: number
  createdAt?: string
  /** Só quando o perfil foi aberto de um servidor de que a pessoa é membro. */
  member?: { role_ids?: string[]; joined_at?: string }
  serverRoles?: Role[]
  ownerId?: string
  userId: string
}

/** Os cargos visíveis do membro, do mais alto para o mais baixo (sem o @everyone). */
function memberRoles(roleIds: string[] | undefined, serverRoles: Role[] | undefined): Role[] {
  const ids = new Set(roleIds ?? [])
  return (serverRoles ?? []).filter((r) => !r.is_default && ids.has(r.id)).sort((a, b) => b.position - a.position)
}

export function cardInfo(input: CardInfoInput): CardInfo {
  const inServer = Boolean(input.member)
  return {
    roles: inServer ? memberRoles(input.member?.role_ids, input.serverRoles) : [],
    isOwner: inServer && input.ownerId === input.userId,
    level: input.level ?? null,
    tier: input.level !== undefined ? levelTier(input.level) : null,
    salinhaSince: formatMemberSince(input.createdAt),
    serverSince: inServer ? formatMemberSince(input.member?.joined_at) : null
  }
}

/** Tem algo para mostrar na caixa. */
export function hasCardInfo(info: CardInfo): boolean {
  return info.isOwner || info.roles.length > 0 || info.tier !== null || info.salinhaSince !== null || info.serverSince !== null
}
