import type { GroupableMember } from './memberGroups'
import { rolesOfMember, type Role } from './permissions'
import { rolePaint, type RolePaint } from './rolePaint'
import { stableBy } from './stableBy'

/** O que o ícone ao lado do nome precisa do cargo. */
export type RoleIconView = Pick<Role, 'name' | 'icon_url' | 'icon_emoji'>

/** O que os cargos dão ao nome da pessoa no servidor. */
export interface MemberLook {
  /** A cor do cargo mais alto que tem cor. */
  paint?: RolePaint
  /** O cargo mais alto que tem ícone (pode não ser o da cor). */
  iconRole?: RoleIconView
}

/** O cargo tem uma imagem ou um emoji de ícone. */
export const hasRoleIcon = (role: RoleIconView): boolean =>
  Boolean(role.icon_url || role.icon_emoji)

const iconOf = stableBy(({ name, icon_url, icon_emoji }: RoleIconView): RoleIconView => ({
  name,
  icon_url,
  icon_emoji
}))

/** O ícone do cargo; igual, devolve o mesmo objeto (a linha não redesenha). */
function roleIconView(role: Role | undefined): RoleIconView | undefined {
  return role && iconOf(JSON.stringify([role.name, role.icon_url, role.icon_emoji]), role)
}

function lookOf(roles: Role[], roleIds: string[] | undefined): MemberLook {
  const own = rolesOfMember(roles, roleIds)
  return { paint: rolePaint(own.find((r) => r.color != null)), iconRole: roleIconView(own.find(hasRoleIcon)) }
}

const lookMaps = new WeakMap<GroupableMember[], { roles: Role[]; map: Map<string, MemberLook> }>()

/**
 * userId -> cor e ícone que os cargos dão (só quem tem algum dos dois).
 * Calculado uma vez por par (membros, cargos): cada linha do chat consulta em O(1).
 */
export function memberLookMap(members: GroupableMember[], roles: Role[]): Map<string, MemberLook> {
  const cached = lookMaps.get(members)
  if (cached?.roles === roles) return cached.map
  const map = new Map<string, MemberLook>()
  const seen = new Set<string>()
  for (const m of members) {
    if (seen.has(m.user_id)) continue
    seen.add(m.user_id)
    const look = lookOf(roles, m.role_ids)
    if (look.paint || look.iconRole) map.set(m.user_id, look)
  }
  lookMaps.set(members, { roles, map })
  return map
}

/**
 * Cor e ícone da pessoa no servidor. Devolve undefined fora de servidor, se o
 * servidor não é o aberto, ou se nenhum cargo dela tem cor ou ícone.
 */
export function serverMemberLook(opts: {
  serverId: string | null | undefined
  currentServerId: string | null | undefined
  userId: string | null | undefined
  members: GroupableMember[]
  roles: Role[]
}): MemberLook | undefined {
  const { serverId, currentServerId, userId, members, roles } = opts
  if (!serverId || !userId || currentServerId !== serverId) return undefined
  return memberLookMap(members, roles).get(userId)
}
