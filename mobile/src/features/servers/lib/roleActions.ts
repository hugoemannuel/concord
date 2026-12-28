import type { UploadFile } from '../../../shared/api/upload'
import { addMemberRole, createRole, deleteRole, removeMemberRole, removeRoleIcon, reorderRoles, setRoleEmoji, updateRole, uploadRoleIcon, type RoleInput } from '../api/roles'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import type { Role } from './permissions'
import { removeRole, sortRoles, stripRoleFromMembers, upsertRole } from './roleList'

// As ações da seção Cargos (as do serverStore do desktop): chamam a API e atualizam os stores do app.

const rolesOf = (serverId: string): Role[] => useServerRolesStore.getState().byServer[serverId] ?? []
const setRoles = (serverId: string, roles: Role[]): void => useServerRolesStore.getState().setRoles(serverId, roles)

export async function createServerRole(serverId: string, input: RoleInput): Promise<Role> {
  const role = await createRole(serverId, input)
  setRoles(serverId, upsertRole(rolesOf(serverId), role))
  return role
}

export async function updateServerRole(serverId: string, roleId: string, input: RoleInput): Promise<void> {
  const role = await updateRole(serverId, roleId, input)
  setRoles(serverId, upsertRole(rolesOf(serverId), role))
}

/** Troca o ícone do cargo por um emoji, ou tira (null). Vale na hora. */
export async function setServerRoleIcon(serverId: string, roleId: string, emoji: string | null): Promise<void> {
  const role = emoji === null ? await removeRoleIcon(serverId, roleId) : await setRoleEmoji(serverId, roleId, emoji)
  setRoles(serverId, upsertRole(rolesOf(serverId), role))
}

/** Troca o ícone do cargo por uma imagem (já quadrada e reduzida). Vale na hora. */
export async function setServerRoleImage(serverId: string, roleId: string, file: UploadFile): Promise<void> {
  setRoles(serverId, upsertRole(rolesOf(serverId), await uploadRoleIcon(serverId, roleId, file)))
}

export async function deleteServerRole(serverId: string, roleId: string): Promise<void> {
  await deleteRole(serverId, roleId)
  setRoles(serverId, removeRole(rolesOf(serverId), roleId))
  const members = useServerMembersStore.getState().byServer[serverId]
  if (members) useServerMembersStore.setState((s) => ({ byServer: { ...s.byServer, [serverId]: stripRoleFromMembers(members, roleId) } }))
}

/** O servidor devolve os cargos na ordem nova; o @everyone e os fixos continuam no fim. */
export async function reorderServerRoles(serverId: string, roleIds: string[]): Promise<void> {
  const updated = await reorderRoles(serverId, roleIds)
  const byId = new Map(updated.map((r) => [r.id, r]))
  setRoles(serverId, sortRoles(rolesOf(serverId).map((r) => ({ ...r, ...byId.get(r.id) }))))
}

/** Dá (has = false) ou tira (has = true) o cargo do membro. */
export async function toggleMemberRole(serverId: string, userId: string, roleId: string, has: boolean): Promise<void> {
  const result = has ? await removeMemberRole(serverId, userId, roleId) : await addMemberRole(serverId, userId, roleId)
  useServerMembersStore.getState().patchMember(serverId, userId, { role_ids: result.role_ids })
}
