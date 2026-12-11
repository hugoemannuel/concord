import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { addMemberRole, deleteRole, updateRole } from '../../api/roles'
import { Perm } from '../../lib/permissions'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { RoleEditorScreen } from './RoleEditorScreen'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({
  listServerRoles: jest.fn(() => new Promise(() => {})),
  updateRole: jest.fn(),
  deleteRole: jest.fn().mockResolvedValue(undefined),
  addMemberRole: jest.fn().mockResolvedValue({ user_id: 'bia', role_ids: ['mods'] })
}))

const everyone = { id: 'e', name: '@everyone', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }
const adm = { id: 'adm', name: 'Admin', position: 2, permissions: Perm.MANAGE_ROLES | Perm.KICK_MEMBERS, is_default: false }
const mods = { id: 'mods', name: 'Mods', position: 1, permissions: 0, is_default: false }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useAuthStore.setState({ user: { id: 'ana' } as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [] } })
  useServerRolesStore.setState({ byServer: { s1: [adm, mods, everyone] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', role_ids: ['adm'] }, { user_id: 'bia', display_name: 'Bia' }] } })
})

describe('RoleEditorScreen', () => {
  it('muda o nome e a cor e salva só o que mexeu', async () => {
    jest.mocked(updateRole).mockResolvedValue({ ...mods, name: 'Moderação', color: 0xe91e63 })
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    expect(screen.getByText('Editar cargo — Mods')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Nome do cargo'), 'Moderação')
    await fireEvent.press(screen.getByRole('radio', { name: 'Cor #e91e63' }))
    expect(screen.getByText('Cuidado: você tem alterações não salvas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(updateRole).toHaveBeenCalledWith('s1', 'mods', { name: 'Moderação', color: 0xe91e63 }))
    expect(useToastStore.getState().current?.text).toBe('Cargo salvo!')
  })

  it('permissões: só liga o que eu tenho', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Permissões' }))
    expect(screen.getByLabelText('Banir membros')).toBeDisabled()
    await fireEvent(screen.getByLabelText('Expulsar membros'), 'valueChange', true)
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeOnTheScreen()
  })

  it('membros: adicionar alguém ao cargo', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={jest.fn()} />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Membros' }))
    expect(screen.getByText('Ninguém tem este cargo ainda.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Adicionar membros'), 'bi')
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Bia' }))
    await waitFor(() => expect(addMemberRole).toHaveBeenCalledWith('s1', 'bia', 'mods'))
    expect(await screen.findByText('Com este cargo — 1')).toBeOnTheScreen()
  })

  it('apagar confirma e volta', async () => {
    const onBack = jest.fn()
    await render(<RoleEditorScreen serverId="s1" roleId="mods" onBack={onBack} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar cargo' }))
    await waitFor(() => expect(deleteRole).toHaveBeenCalledWith('s1', 'mods'))
    expect(onBack).toHaveBeenCalled()
  })

  it('cargo acima do meu: só ver; @everyone só tem Permissões', async () => {
    const { unmount } = await render(<RoleEditorScreen serverId="s1" roleId="adm" onBack={jest.fn()} />)
    expect(screen.getByText('Este cargo está acima do seu: você pode ver, mas não editar.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Apagar' })).toBeNull()
    await unmount()
    await render(<RoleEditorScreen serverId="s1" roleId="e" onBack={jest.fn()} />)
    expect(screen.getByText('Permissões padrão (@everyone)')).toBeOnTheScreen()
    expect(screen.queryByRole('tab', { name: 'Exibição' })).toBeNull()
  })

  it('cargo que sumiu', async () => {
    await render(<RoleEditorScreen serverId="s1" roleId="x" onBack={jest.fn()} />)
    expect(screen.getByText('Este cargo não existe mais.')).toBeOnTheScreen()
  })
})
