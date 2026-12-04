import { computeBase, computeChannel, everyoneRole, rolesOfMember, type ChannelKind, type ChannelOverwrite, type Role } from './permissions'

/** O mínimo do canal que o cálculo usa (o Channel da API satisfaz). */
export interface AccessChannel {
  id: string
  type?: ChannelKind
  overwrites?: ChannelOverwrite[] | null
}

export interface ChannelAccessInput {
  ownerId: string | undefined
  meId: string | undefined
  /** Os meus cargos no servidor (sem o @everyone), do myRolesStore. */
  myRoleIds: string[]
  roles: Role[]
  channel: AccessChannel | undefined
}

/** As minhas permissões num canal: o mesmo cálculo do servidor (0 se falta a conta ou o canal). */
export function channelPermsOf({ ownerId, meId, myRoleIds, roles, channel }: ChannelAccessInput): number {
  if (!meId || !channel) return 0
  const everyone = everyoneRole(roles)
  const base = computeBase(ownerId, meId, everyone?.permissions ?? 0, rolesOfMember(roles, myRoleIds))
  return computeChannel(base, channel.type ?? 'text', channel.overwrites ?? [], everyone?.id, meId, myRoleIds)
}
