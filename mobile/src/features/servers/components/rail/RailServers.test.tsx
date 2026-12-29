import { act, fireEvent, render as renderBare, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { usePendingCountsStore } from '../../../joinrequests/store/pendingCountsStore'
import { getServerLayout, saveServerLayout } from '../../api/serverLayout'
import type { Server } from '../../api/servers'
import type { RailLayoutItem } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { RailServers } from './RailServers'

/** O arrasto do trilho precisa da raiz dos gestos (no app ela está no layout). */
const render = (screenUi: ReactElement) => renderBare(screenUi, { wrapper: GestureHandlerRootView })

jest.mock('../../api/serverLayout', () => ({ getServerLayout: jest.fn(), saveServerLayout: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const servers = ['Alfa', 'Beta', 'Gama'].map((name) => ({ id: name.toLowerCase(), name, owner_id: 'u' }))
const srv = (server_id: string): RailLayoutItem => ({ kind: 'server', server_id })
const folder = (server_ids: string[]): RailLayoutItem => ({ kind: 'folder', id: 'p1', name: 'Jogos', server_ids })
const order = (): string[] => screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string)

async function open(items: RailLayoutItem[], shown: Server[] = servers) {
  jest.mocked(getServerLayout).mockResolvedValue(items)
  jest.mocked(saveServerLayout).mockImplementation(async (saved) => saved)
  await render(<RailServers servers={shown} selectedId={null} onSelect={jest.fn()} />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  useServerLayoutStore.setState({ items: [], collapsedFolders: {} })
  usePendingCountsStore.setState({ counts: {} })
  useUnreadStore.getState().reset()
})

describe('RailServers', () => {
  it('segue a ordem e as pastas da conta; o servidor novo vai para o fim', async () => {
    await open([srv('gama'), folder(['alfa'])])
    expect(order()).toEqual(['Gama', 'Pasta Jogos', 'Alfa', 'Beta'])
  })

  it('recolher a pasta esconde os servidores dela', async () => {
    await open([folder(['alfa', 'beta'])])
    await fireEvent.press(screen.getByRole('button', { name: 'Pasta Jogos' }))
    expect(order()).toEqual(['Pasta Jogos', 'Gama'])
  })

  it('segurar um servidor: descer e criar pasta', async () => {
    await open([srv('alfa'), srv('beta'), srv('gama')])
    await fireEvent(screen.getByRole('button', { name: 'Alfa' }), 'longPress')
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Mover para baixo' }))
    expect(saveServerLayout).toHaveBeenLastCalledWith([srv('beta'), srv('alfa'), srv('gama')])
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Criar pasta' }))
    await fireEvent.changeText(screen.getByLabelText('Nome da pasta'), 'Amigos')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Gama' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(saveServerLayout).toHaveBeenLastCalledWith([srv('beta'), expect.objectContaining({ kind: 'folder', name: 'Amigos', server_ids: ['alfa', 'gama'] })])
  })

  it('segurar a pasta: desfazer devolve os servidores', async () => {
    await open([folder(['alfa', 'beta']), srv('gama')])
    await fireEvent(screen.getByRole('button', { name: 'Pasta Jogos' }), 'longPress')
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Desfazer pasta' }))
    expect(saveServerLayout).toHaveBeenLastCalledWith([srv('alfa'), srv('beta'), srv('gama')])
  })

  it('segurar sem arrastar abre o menu do servidor ou da pasta', async () => {
    await open([srv('gama'), folder(['alfa', 'beta'])])
    for (const [i, id] of ['gama', 'p1'].entries()) {
      await fireEvent(screen.getByTestId(`rail-${id}`), 'layout', { nativeEvent: { layout: { x: 0, y: i * 56, width: 48, height: 48 } } })
    }
    const hold = (y: number) => act(() => fireGestureHandler(getByGestureTestId('trilho-arrastar'), [{ state: State.BEGAN, x: 24, y }, { state: State.ACTIVE, x: 24, y }, { state: State.END, x: 24, y }]))
    await hold(20)
    expect(screen.getByText('Gama')).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Criar pasta' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await hold(76)
    expect(screen.getByRole('menuitem', { name: 'Desfazer pasta' })).toBeOnTheScreen()
  })

  it('segurar e arrastar para baixo do outro muda a ordem na conta', async () => {
    await open([srv('alfa'), srv('beta'), srv('gama')])
    for (const [i, id] of ['alfa', 'beta', 'gama'].entries()) {
      await fireEvent(screen.getByTestId(`rail-${id}`), 'layout', { nativeEvent: { layout: { x: 0, y: i * 56, width: 48, height: 48 } } })
    }
    const at = (state: State, y: number) => ({ state, x: 24, y })
    await act(() => fireGestureHandler(getByGestureTestId('trilho-arrastar'), [at(State.BEGAN, 20), at(State.ACTIVE, 20), at(State.ACTIVE, 60), at(State.ACTIVE, 100), at(State.END, 100)]))
    expect(saveServerLayout).toHaveBeenLastCalledWith([srv('beta'), srv('alfa'), srv('gama')])
    expect(screen.queryByRole('menuitem')).toBeNull()
  })

  it('servidor suspenso: marcado, sem os outros selos, também dentro da pasta recolhida', async () => {
    usePendingCountsStore.setState({ counts: { beta: 2 } })
    useUnreadStore.setState({ byServer: { beta: 3, gama: 1 } })
    const shown = servers.map((s) => (s.id === 'beta' ? { ...s, suspended_at: '2026-12-28T15:00:00Z' } : s))
    await open([folder(['beta', 'gama'])], shown)
    expect(screen.getByRole('button', { name: 'Beta (suspenso)' })).toBeOnTheScreen()
    expect(screen.getAllByTestId('rail-suspenso')).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Pasta Jogos' }))
    expect(screen.getByRole('button', { name: 'Pasta Jogos, 1 mensagem não lida' })).toBeOnTheScreen()
  })

  it('selo de pedidos de entrada no ícone', async () => {
    usePendingCountsStore.setState({ counts: { beta: 2 } })
    await open([])
    expect(screen.getByRole('button', { name: 'Beta, 2 pedidos de entrada' })).toBeOnTheScreen()
  })
})
