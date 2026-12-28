import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { mockHardwareBack } from '../../../../../tests/mocks/hardwareBack'
import { useToastStore } from '../../../../shared/store/toastStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { callController } from '../../../call/lib/callRuntime'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { fetchEvents } from '../../../events/api/events'
import { setServerNotifySettings } from '../../../notifications/api/notificationSettings'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { hideMutedPref } from '../../store/hideMutedPref'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useSelectedServerStore } from '../../store/selectedServerStore'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ServerMenuSheet } from './ServerMenuSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => jest.fn()) }))
jest.mock('../../../call/lib/callRuntime', () => ({ callController: { joinChannel: jest.fn().mockResolvedValue(undefined) } }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../../events/api/events', () => ({ fetchEvents: jest.fn(), fetchEventAccess: jest.fn(() => new Promise(() => {})), fetchGoing: jest.fn(() => new Promise(() => {})), sendRsvp: jest.fn(), eventBannerUrl: jest.fn() }))
jest.mock('../../../notifications/api/notificationSettings', () => ({ setServerNotifySettings: jest.fn() }))

const server = { id: 's1', name: 'Sala', owner_id: 'dono' }
const channel = (id: string, name: string, type = 'text') => ({ id, name, type, server_id: 's1' }) as never
const names = (): string[] => screen.getAllByRole('menuitem').map((el) => el.props.accessibilityLabel as string)
const press = (name: string) => fireEvent.press(screen.getByRole('menuitem', { name }))
const onClose = jest.fn()
const open = () => render(<ServerMenuSheet server={server} moveItems={<Text>itens de mover</Text>} onClose={onClose} />)

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'eu', username: 'eu' } as never })
  useServersStore.setState({ servers: [server], channelsByServer: { s1: [channel('c1', 'geral'), channel('v1', 'Palco', 'voice')] } })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'eu' }] } })
  useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: 1, is_default: true }] } })
  useNotifySettingsStore.getState().reset()
  useUnreadStore.getState().reset()
  useSelectedServerStore.getState().select('outro')
})

describe('menu do ícone do servidor', () => {
  it('membro: tudo do desktop, na ordem dele, com os itens de mover no lugar', async () => {
    await open()
    expect(names()).toEqual(['Marcar como lido', 'Publicar partida', 'Silenciar servidor', 'Notificações do servidor', 'Ocultar canais silenciados', 'Nível do servidor', 'Perfil do servidor', 'Editar perfil do servidor', 'Eventos', 'Denunciar servidor', 'Sair do servidor'])
    expect(screen.getByText('Mover para…')).toBeOnTheScreen()
    expect(screen.getByText('itens de mover')).toBeOnTheScreen()
  })

  it('Marcar como lido apaga o ponto do servidor e dos canais', async () => {
    useUnreadStore.getState().add('c1', 's1')
    await open()
    await press('Marcar como lido')
    expect(useUnreadStore.getState()).toMatchObject({ byChannel: {}, byServer: {} })
    expect(onClose).toHaveBeenCalled()
  })

  it('Silenciar servidor pede por quanto tempo; silenciado, oferece reativar', async () => {
    jest.mocked(setServerNotifySettings).mockImplementation(async (_id, settings) => settings)
    await open()
    await press('Silenciar servidor')
    expect(names()).toEqual(['Por 15 minutos', 'Por 1 hora', 'Por 8 horas', 'Por 24 horas', 'Até eu reativar'])
    await press('Até eu reativar')
    expect(setServerNotifySettings).toHaveBeenLastCalledWith('s1', expect.objectContaining({ muted: true, muted_until: null }))
  })

  it('servidor silenciado: Reativar servidor; se o servidor recusar, avisa', async () => {
    jest.mocked(setServerNotifySettings).mockRejectedValue(new Error('x'))
    useNotifySettingsStore.setState({ servers: { s1: { muted: true, muted_until: null, level: 'mentions', suppress_everyone: false } } })
    await open()
    await press('Reativar servidor')
    expect(setServerNotifySettings).toHaveBeenCalledWith('s1', expect.objectContaining({ muted: false, level: 'mentions' }))
    await act(async () => {})
    expect(useToastStore.getState().current?.text).toBe('Não foi possível silenciar o servidor.')
  })

  it('Voltar nas durações leva de volta ao menu', async () => {
    const back = mockHardwareBack()
    await open()
    await press('Silenciar servidor')
    expect(screen.getByText('Por 1 hora')).toBeOnTheScreen()
    await back()
    expect(screen.getByRole('menuitem', { name: 'Marcar como lido' })).toBeOnTheScreen()
  })

  it('Ocultar canais silenciados liga e desliga', async () => {
    await open()
    await press('Ocultar canais silenciados')
    expect(hideMutedPref.get('eu', 's1')).toBe(true)
    expect(screen.getByRole('menuitem', { name: 'Ocultar canais silenciados' }).props.accessibilityState.checked).toBe(true)
    await press('Ocultar canais silenciados')
    expect(hideMutedPref.get('eu', 's1')).toBe(false)
  })

  it('Criar canal abre antes o servidor em que ele vai nascer', async () => {
    useAuthStore.setState({ user: { id: 'dono' } as never })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'dono' }] } })
    await open()
    await press('Criar canal')
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
    expect(useChannelEditorStore.getState().dialog).toEqual({ kind: 'create-channel', serverId: 's1' })
  })

  it('Eventos: do servidor clicado, com a entrada na sala aberta', async () => {
    const at = '2026-12-28T20:00:00Z'
    const event = { id: 'e1', server_id: 's1', title: 'Noite de jogos', description: '', banner_id: null, starts_at: at, next_start_at: at, duration_minutes: 60, game_name: null, voice_channel_id: 'v1', text_channel_id: null, recurrence: 'none', going_count: 0, my_rsvp: true }
    jest.mocked(fetchEvents).mockResolvedValue([event] as never)
    await open()
    await press('Eventos')
    await fireEvent.press(await screen.findByText('Noite de jogos'))
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na sala' }))
    expect(callController.joinChannel).toHaveBeenCalledWith({ id: 'v1', name: 'Palco', serverId: 's1' })
    expect(mockPush).toHaveBeenCalledWith('/chamada')
    expect(onClose).toHaveBeenCalled()
  })
})
