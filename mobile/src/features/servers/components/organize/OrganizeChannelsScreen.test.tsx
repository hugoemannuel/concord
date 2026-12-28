import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { useAuthStore } from '../../../auth/store/authStore'
import { ROW_HEIGHT } from '../../hooks/useRowDrag'
import { saveChannelLayout } from '../../lib/saveChannelLayout'
import { collapsedCategoriesPref } from '../../store/collapsedCategoriesPref'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { OrganizeChannelsScreen } from './OrganizeChannelsScreen'

jest.mock('../../lib/saveChannelLayout', () => ({ saveChannelLayout: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))

const channel = (id: string) => ({ id, server_id: 's1', name: id, type: 'text' as const, created_by: '', created_at: '', updated_at: '' })
const place = (channel_id: string, category_id: string | null, position: number) => ({ channel_id, category_id, position })
// Na tela: a, b, [Jogos], c, [Casa]
const layout = { categories: [{ id: 'k1', name: 'Jogos', position: 0 }, { id: 'k2', name: 'Casa', position: 1 }], channels: [place('a', null, 0), place('b', null, 1), place('c', 'k1', 0)], revision: 'r' }
const saved = () => {
  const next = jest.mocked(saveChannelLayout).mock.calls[0][1]
  return [next.categories.map((c) => c.id).join(), ...next.channels.map((c) => `${c.category_id ?? '-'}:${c.channel_id}`)]
}
const loadChannels = jest.fn().mockResolvedValue(undefined)

/** Segura a alça da linha e desce (ou sobe) tantas linhas. */
const drag = (id: string, lines: number) =>
  act(async () => {
    const at = { translationY: lines * ROW_HEIGHT, absoluteY: 300 }
    fireGestureHandler(getByGestureTestId(`arrastar-${id}`), [{ state: State.BEGAN }, { state: State.ACTIVE, translationY: 0, absoluteY: 300 }, { state: State.ACTIVE, ...at }, { state: State.END, ...at }])
  })
const open = () => render(<OrganizeChannelsScreen serverId="s1" onBack={jest.fn()} />, { wrapper: GestureHandlerRootView })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'dono' } as never })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'dono' }, { user_id: 'eu' }] } })
  useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: 1, is_default: true }] } })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: ['a', 'b', 'c'].map(channel) }, layoutByServer: { s1: layout }, channelsError: {}, loadChannels })
})

describe('OrganizeChannelsScreen', () => {
  it('soltar um canal embaixo de uma categoria leva ele para lá, e ela abre se estava recolhida', async () => {
    collapsedCategoriesPref.set('dono', 's1', ['k1', 'k2'])
    await open()
    await drag('a', 2)
    expect(saved()).toEqual(['k1,k2', '-:b', 'k1:a', 'k1:c'])
    expect(collapsedCategoriesPref.get('dono', 's1')).toEqual(['k2'])
  })

  it('arrastar a categoria leva os canais dela', async () => {
    await open()
    await drag('k2', -1)
    expect(saved()).toEqual(['k2,k1', '-:a', '-:b', 'k1:c'])
  })

  it('soltar no mesmo lugar não grava', async () => {
    await open()
    await drag('b', 0)
    expect(saveChannelLayout).not.toHaveBeenCalled()
  })

  it('sem arrastar, pelo leitor de tela: sobe e desce', async () => {
    await open()
    await fireEvent(screen.getByLabelText('b'), 'accessibilityAction', { nativeEvent: { actionName: 'up' } })
    expect(saved()).toEqual(['k1,k2', '-:b', '-:a', 'k1:c'])
    jest.mocked(saveChannelLayout).mockClear()
    await fireEvent(screen.getByLabelText('Categoria Jogos'), 'accessibilityAction', { nativeEvent: { actionName: 'down' } })
    expect(saved()[0]).toBe('k2,k1')
  })

  it('quem não gerencia canais não organiza', async () => {
    useAuthStore.setState({ user: { id: 'eu' } as never })
    await open()
    expect(screen.getByText('Você não tem acesso a esta seção.')).toBeOnTheScreen()
  })

  it('não carregou: tenta de novo', async () => {
    useServersStore.setState({ layoutByServer: {}, channelsError: { s1: true } })
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(loadChannels).toHaveBeenCalledTimes(2)
  })
})
