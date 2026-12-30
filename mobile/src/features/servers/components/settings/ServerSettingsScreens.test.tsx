import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { Perm } from '../../lib/permissions'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ServerSettingsHome } from './ServerSettingsHome'
import { ServerSettingsSectionScreen } from './ServerSettingsSectionScreen'

jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/servers', () => ({ listBans: jest.fn().mockResolvedValue([]) }))
jest.mock('../../../joinrequests/api/joinRequests', () => ({ fetchPendingRequests: jest.fn().mockResolvedValue([{ id: 'r1' }, { id: 'r2' }]) }))
jest.mock('../../../reports/api/reports', () => ({
  fetchServerReportsCount: jest.fn().mockResolvedValue({ open_count: 3 }),
  fetchServerReports: jest.fn().mockResolvedValue([])
}))

const setup = (meId: string, perms = 0) => {
  useAuthStore.setState({ user: { id: meId } as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: {} })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: meId }] } })
  useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: perms, is_default: true }] } })
}

describe('configurações do servidor', () => {
  it('o dono vê Perfil, Membros e Banimentos; tocar abre a seção', async () => {
    setup('dono')
    const onOpenSection = jest.fn()
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={onOpenSection} />)
    expect(screen.getByText('Sala')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Banimentos' }))
    expect(onOpenSection).toHaveBeenCalledWith('bans')
    expect(screen.getByRole('button', { name: 'Perfil do servidor' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Membros' })).toBeOnTheScreen()
  })

  it('sem permissão: o aviso, e a seção não abre', async () => {
    setup('ana', Perm.VIEW_CHANNEL)
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={jest.fn()} />)
    expect(screen.getByText('Você não tem permissão para mudar as configurações deste servidor.')).toBeOnTheScreen()
    await render(<ServerSettingsSectionScreen serverId="s1" id="bans" onBack={jest.fn()} />)
    expect(screen.getByText('Você não tem acesso a esta seção.')).toBeOnTheScreen()
  })

  it('com permissão, a seção abre com o título', async () => {
    setup('ana', Perm.BAN_MEMBERS)
    await render(<ServerSettingsSectionScreen serverId="s1" id="bans" onBack={jest.fn()} />)
    expect(screen.getByText('Banimentos')).toBeOnTheScreen()
    expect(await screen.findByText('Ninguém está banido deste servidor.')).toBeOnTheScreen()
  })

  it('Pedidos de entrada: apenas administrador vê o selo e a seção', async () => {
    setup('ana', Perm.MANAGE_SERVER)
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={jest.fn()} />)
    expect(screen.queryByRole('button', { name: /Pedidos de entrada/ })).toBeNull()

    setup('ana', Perm.ADMINISTRATOR)
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={jest.fn()} />)
    expect(await screen.findByRole('button', { name: 'Pedidos de entrada, 2 pendentes' })).toBeOnTheScreen()
  })

  it('Denúncias: apenas administrador vê o selo e abre a seção', async () => {
    setup('ana', Perm.MANAGE_SERVER)
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={jest.fn()} />)
    expect(screen.queryByRole('button', { name: /Denúncias/ })).toBeNull()

    setup('ana', Perm.ADMINISTRATOR)
    await render(<ServerSettingsHome serverId="s1" onBack={jest.fn()} onOpenSection={jest.fn()} />)
    expect(await screen.findByRole('button', { name: 'Denúncias, 3 pendentes' })).toBeOnTheScreen()

    await render(<ServerSettingsSectionScreen serverId="s1" id="reports" onBack={jest.fn()} />)
    expect(screen.getByText('Denúncias')).toBeOnTheScreen()
    expect(await screen.findByText('Nenhuma denúncia em aberto.')).toBeOnTheScreen()
  })
})
