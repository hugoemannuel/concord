import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { usePendingCountsStore } from '../../../joinrequests/store/pendingCountsStore'
import { getServerLayout, saveServerLayout } from '../../api/serverLayout'
import type { RailLayoutItem } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { RailServers } from './RailServers'

jest.mock('../../api/serverLayout', () => ({ getServerLayout: jest.fn(), saveServerLayout: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const servers = ['Alfa', 'Beta', 'Gama'].map((name) => ({ id: name.toLowerCase(), name, owner_id: 'u' }))
const srv = (server_id: string): RailLayoutItem => ({ kind: 'server', server_id })
const folder = (server_ids: string[]): RailLayoutItem => ({ kind: 'folder', id: 'p1', name: 'Jogos', server_ids })
const order = (): string[] => screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string)

async function open(items: RailLayoutItem[]) {
  jest.mocked(getServerLayout).mockResolvedValue(items)
  jest.mocked(saveServerLayout).mockImplementation(async (saved) => saved)
  await render(<RailServers servers={servers} selectedId={null} onSelect={jest.fn()} unreadServers={{}} />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  useServerLayoutStore.setState({ items: [], collapsedFolders: {} })
  usePendingCountsStore.setState({ counts: {} })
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

  it('selo de pedidos de entrada no ícone', async () => {
    usePendingCountsStore.setState({ counts: { beta: 2 } })
    await open([])
    expect(screen.getByRole('button', { name: 'Beta, 2 pedidos de entrada' })).toBeOnTheScreen()
  })
})
