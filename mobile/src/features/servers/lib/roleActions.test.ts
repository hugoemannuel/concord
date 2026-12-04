import { addMemberRole, createRole, deleteRole, removeMemberRole, reorderRoles, updateRole } from '../api/roles'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { createServerRole, deleteServerRole, reorderServerRoles, toggleMemberRole, updateServerRole } from './roleActions'

jest.mock('../api/roles', () => ({
  createRole: jest.fn(),
  updateRole: jest.fn(),
  deleteRole: jest.fn().mockResolvedValue(undefined),
  reorderRoles: jest.fn(),
  addMemberRole: jest.fn(),
  removeMemberRole: jest.fn()
}))

const everyone = { id: 'e', name: '@everyone', position: 0, permissions: 1, is_default: true }
const a = { id: 'a', name: 'A', position: 2, permissions: 0, is_default: false }
const b = { id: 'b', name: 'B', position: 1, permissions: 0, is_default: false }
const roles = (): string[] => (useServerRolesStore.getState().byServer.s1 ?? []).map((r) => r.id)

beforeEach(() => {
  jest.clearAllMocks()
  useServerRolesStore.setState({ byServer: { s1: [a, b, everyone] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', role_ids: ['a', 'b'] }] } })
})

describe('roleActions', () => {
  it('criar entra na ordem e editar troca o cargo', async () => {
    jest.mocked(createRole).mockResolvedValue({ id: 'n', name: 'novo cargo', position: 3, permissions: 0, is_default: false })
    await createServerRole('s1', { name: 'novo cargo' })
    expect(roles()).toEqual(['n', 'a', 'b', 'e'])
    jest.mocked(updateRole).mockResolvedValue({ ...b, name: 'Bê' })
    await updateServerRole('s1', 'b', { name: 'Bê' })
    expect(useServerRolesStore.getState().byServer.s1?.find((r) => r.id === 'b')?.name).toBe('Bê')
  })

  it('apagar tira da lista e dos membros', async () => {
    await deleteServerRole('s1', 'a')
    expect(deleteRole).toHaveBeenCalledWith('s1', 'a')
    expect(roles()).toEqual(['b', 'e'])
    expect(useServerMembersStore.getState().byServer.s1?.[0]?.role_ids).toEqual(['b'])
  })

  it('reordenar usa as posições do servidor', async () => {
    jest.mocked(reorderRoles).mockResolvedValue([{ ...b, position: 2 }, { ...a, position: 1 }])
    await reorderServerRoles('s1', ['b', 'a'])
    expect(roles()).toEqual(['b', 'a', 'e'])
  })

  it('dar e tirar cargo do membro', async () => {
    jest.mocked(removeMemberRole).mockResolvedValue({ user_id: 'ana', role_ids: ['b'] })
    await toggleMemberRole('s1', 'ana', 'a', true)
    expect(useServerMembersStore.getState().byServer.s1?.[0]?.role_ids).toEqual(['b'])
    jest.mocked(addMemberRole).mockResolvedValue({ user_id: 'ana', role_ids: ['b', 'a'] })
    await toggleMemberRole('s1', 'ana', 'a', false)
    expect(addMemberRole).toHaveBeenCalledWith('s1', 'ana', 'a')
  })
})
