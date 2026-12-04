import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createRole, reorderRoles } from '../../api/roles'
import { Perm } from '../../lib/permissions'
import { serverAccess } from '../../lib/serverAccess'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { RolesSection } from './RolesSection'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../api/roles', () => ({ createRole: jest.fn(), reorderRoles: jest.fn() }))

const everyone = { id: 'e', name: '@everyone', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }
const adm = { id: 'adm', name: 'Admin', position: 3, permissions: Perm.MANAGE_ROLES, is_default: false }
const mods = { id: 'mods', name: 'Mods', position: 2, permissions: 0, is_default: false, color: 0x3498db }
const vip = { id: 'vip', name: 'VIP', position: 1, permissions: 0, is_default: false }
const roles = [vip, everyone, mods, adm]
const members = [{ user_id: 'ana', role_ids: ['adm'] }, { user_id: 'bia', role_ids: ['vip'] }, { user_id: 'caio', role_ids: ['vip'] }]
const access = serverAccess({ ownerId: 'dono', meId: 'ana', members, roles, channels: [] })

beforeEach(() => {
  jest.clearAllMocks()
  useServerRolesStore.setState({ byServer: { s1: roles } })
  useServerMembersStore.setState({ byServer: { s1: members } })
})

describe('RolesSection', () => {
  it('lista na hierarquia com a contagem; @everyone por último', async () => {
    await render(<RolesSection serverId="s1" access={access} />)
    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel).filter((l: string) => !/^(Subir|Descer|Criar)/.test(l ?? ''))
    expect(labels).toEqual(['Admin, 1 membros', 'Mods, 0 membros', 'VIP, 2 membros', '@everyone'])
  })

  it('só sobe e desce o que está abaixo do meu cargo', async () => {
    jest.mocked(reorderRoles).mockResolvedValue([{ ...vip, position: 2 }, { ...mods, position: 1 }])
    await render(<RolesSection serverId="s1" access={access} />)
    expect(screen.getByRole('button', { name: 'Subir Mods' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Descer Admin' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('button', { name: 'Subir VIP' }))
    await waitFor(() => expect(reorderRoles).toHaveBeenCalledWith('s1', ['adm', 'vip', 'mods']))
  })

  it('tocar abre o editor; Criar cargo cria e abre', async () => {
    jest.mocked(createRole).mockResolvedValue({ id: 'n', name: 'novo cargo', position: 1, permissions: 0, is_default: false })
    await render(<RolesSection serverId="s1" access={access} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mods, 0 membros' }))
    expect(mockPush).toHaveBeenCalledWith('/servidor/s1/configuracoes/cargo/mods')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar cargo' }))
    await waitFor(() => expect(mockPush).toHaveBeenLastCalledWith('/servidor/s1/configuracoes/cargo/n'))
    expect(createRole).toHaveBeenCalledWith('s1', { name: 'novo cargo' })
  })
})
