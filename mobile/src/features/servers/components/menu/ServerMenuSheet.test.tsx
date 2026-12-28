import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { useBoasVindasStore } from '../../../boasvindas/store/boasVindasStore'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { createReport } from '../../../reports/api/reports'
import { deleteServer, getInviteCode, leaveServer } from '../../api/servers'
import { useServersStore } from '../../store/serversStore'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { ServerMenuSheet } from './ServerMenuSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn().mockResolvedValue([]) }))
jest.mock('../../../reports/api/reports', () => ({ createReport: jest.fn().mockResolvedValue({ id: 'r1' }) }))
jest.mock('../../../friends/api/friends', () => ({ listFriends: jest.fn().mockResolvedValue([]), listPending: jest.fn().mockResolvedValue([]), listBlocked: jest.fn().mockResolvedValue([]) }))
jest.mock('../../api/servers', () => ({
  leaveServer: jest.fn().mockResolvedValue(undefined),
  deleteServer: jest.fn().mockResolvedValue(undefined),
  getInviteCode: jest.fn().mockResolvedValue({ code: 'K7P2QX9M' }),
  setMemberNickname: jest.fn().mockResolvedValue({ nickname: 'Hu' }),
  rotateInviteCode: jest.fn()
}))

const server = { id: 's1', name: 'Sala', owner_id: 'dono' }

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu' } as never })
  useServersStore.setState({ servers: [server], channelsByServer: {} })
  useNotifySettingsStore.getState().reset()
})

describe('ServerMenuSheet', () => {
  it('membro: Sair do servidor pede confirmação e tira da lista', async () => {
    await render(<ServerMenuSheet server={server} onClose={jest.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'Deletar servidor' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sair do servidor' }))
    expect(screen.getByText('Sair de Sala')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair do servidor' }))
    await waitFor(() => expect(useServersStore.getState().servers).toEqual([]))
    expect(leaveServer).toHaveBeenCalledWith('s1')
  })

  it('servidor oficial: sair avisa que volta sem convite, pelo rank', async () => {
    await render(<ServerMenuSheet server={{ ...server, official: true }} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sair do servidor' }))
    expect(screen.getByText(/Para voltar, é só abrir o rank de servidores\./)).toBeOnTheScreen()
    expect(screen.queryByText(/novo convite/)).toBeNull()
  })

  it('membro: Denunciar servidor abre os motivos de conduta e envia para a equipe', async () => {
    const onClose = jest.fn()
    await render(<ServerMenuSheet server={server} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Denunciar servidor' }))
    expect(screen.getByText(/Quem administra o servidor não vê quem denunciou/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Discurso de ódio' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(createReport).toHaveBeenCalledWith(
      expect.objectContaining({ target_type: 'server', destination: 'salinha', category: 'hate_speech', server_id: 's1' })
    )
  })

  it('dono: Deletar servidor no lugar de Sair', async () => {
    useAuthStore.setState({ user: { id: 'dono' } as never })
    await render(<ServerMenuSheet server={server} onClose={jest.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'Sair do servidor' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Denunciar servidor' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Deletar servidor' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Deletar servidor' }))
    await waitFor(() => expect(deleteServer).toHaveBeenCalledWith('s1'))
  })

  it('Convidar pessoas mostra o link; Notificações abre a folha do servidor', async () => {
    const onClose = jest.fn()
    const { unmount } = await render(<ServerMenuSheet server={server} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Convidar pessoas' }))
    expect(await screen.findByText('https://app-salinha.bhrx.com.br/convite/K7P2QX9M')).toBeOnTheScreen()
    expect(getInviteCode).toHaveBeenCalledWith('s1')
    await unmount()
    await render(<ServerMenuSheet server={server} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Notificações do servidor' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', name: 'Sala' })
  })

  it('dono: Configurações do servidor abre a tela; Alterar apelido abre o próprio', async () => {
    useAuthStore.setState({ user: { id: 'dono' } as never })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'dono', username: 'dono', display_name: 'Dono' }] } })
    useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: 0, is_default: true }] } })
    const onClose = jest.fn()
    await render(<ServerMenuSheet server={server} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Configurações do servidor' }))
    expect(mockPush).toHaveBeenCalledWith('/servidor/s1/configuracoes')
    expect(screen.getByRole('menuitem', { name: 'Criar canal' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Criar categoria' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Alterar apelido' }))
    expect(screen.getByText('Alterar apelido')).toBeOnTheScreen()
  })

  it('membro comum sem permissões: nem Configurações nem Alterar apelido', async () => {
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'eu' }] } })
    useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: 1, is_default: true }] } })
    await render(<ServerMenuSheet server={server} onClose={jest.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'Configurações do servidor' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Alterar apelido' })).toBeNull()
  })

  it('Regras e respostas: só quando há o que rever, e abre a tela das boas-vindas', async () => {
    useBoasVindasStore.getState().reset()
    const { unmount } = await render(<ServerMenuSheet server={server} onClose={jest.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'Regras e respostas' })).toBeNull()
    await unmount()
    useBoasVindasStore.getState().put('s1', { enabled: true, rules: ['r'], questions: [], show: false } as never)
    const onClose = jest.fn()
    await render(<ServerMenuSheet server={server} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Regras e respostas' }))
    expect(onClose).toHaveBeenCalled()
    expect(useBoasVindasStore.getState().open).toEqual({ serverId: 's1', mode: 'review' })
  })
})
