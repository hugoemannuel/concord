// Cor e ícone dos cargos (do desktop: servers/lib/rolePaint.ts e memberLook.ts). Mudou lá, mude aqui.
// A cor que o nome mostra (legível no tema de agora) sai de roleInk.ts. Puro.
import { roleColorCss } from './permissions'

export type RoleColorStyle = 'solid' | 'gradient' | 'holographic'

/** O que a cor e o ícone precisam saber de um cargo. */
export interface LookRole {
  id: string
  name?: string
  position: number
  is_default: boolean
  color?: number | null
  color_style?: string
  color_secondary?: number | null
  icon_url?: string | null
  icon_emoji?: string | null
}

/** As três cores do preset (backend/internal/role/color.go; um teste confere). */
export const HOLOGRAPHIC_COLORS = [0xa9c9ff, 0xffbbec, 0xffc3a0] as const

/** O estilo do cargo; ausente ou desconhecido (app desatualizado) é a cor lisa. */
export const roleColorStyle = (style: string | undefined): RoleColorStyle => (style === 'gradient' || style === 'holographic' ? style : 'solid')

/** As cores do cargo em CSS: nenhuma, uma (lisa), duas ou três. */
export function roleColors(role: Pick<LookRole, 'color' | 'color_style' | 'color_secondary'>): string[] {
  const first = roleColorCss(role.color)
  if (!first) return []
  const style = roleColorStyle(role.color_style)
  if (style === 'holographic') return HOLOGRAPHIC_COLORS.map((c) => roleColorCss(c) ?? first)
  const second = style === 'gradient' ? roleColorCss(role.color_secondary) : undefined
  return second ? [first, second] : [first]
}

/** O que os cargos dão ao nome da pessoa no servidor. */
export interface MemberLook {
  /** A cor do cargo mais alto que tem cor. */
  color?: string
  /** O cargo mais alto que tem cor: RoleName pinta o nome com ele. */
  colorRole?: LookRole
  /** O cargo mais alto que tem ícone (pode não ser o da cor). */
  iconRole?: LookRole
}

const hasIcon = (role: LookRole): boolean => Boolean(role.icon_url || role.icon_emoji)

/** Cor e ícone que os cargos da pessoa dão ao nome dela. */
export function memberLook(roles: readonly LookRole[], roleIds: string[] | undefined): MemberLook {
  const ids = new Set(roleIds ?? [])
  const own = roles.filter((r) => !r.is_default && ids.has(r.id)).sort((a, b) => b.position - a.position)
  const colorRole = own.find((r) => r.color != null)
  return { color: roleColorCss(colorRole?.color), colorRole, iconRole: own.find(hasIcon) }
}
