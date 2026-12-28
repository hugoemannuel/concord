import { fireEvent, render, screen } from '@testing-library/react-native'
import { saveChannelLayout } from '../../lib/saveChannelLayout'
import { useServersStore } from '../../store/serversStore'
import { CategoryMoveItems, ChannelCategoryField, ChannelMoveItems, OrganizeItem } from './MoveItems'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../lib/saveChannelLayout', () => ({ saveChannelLayout: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const channel = (id: string) => ({ id, server_id: 's1', name: id, type: 'text' as const, created_by: '', created_at: '', updated_at: '' })
const place = (channel_id: string, category_id: string | null, position: number) => ({ channel_id, category_id, position })
const saved = () => {
  const { categories, channels } = jest.mocked(saveChannelLayout).mock.calls[0][1]
  return { categories: categories.map((c) => c.id), channels: channels.map((c) => `${c.category_id ?? '-'}:${c.channel_id}`) }
}

beforeEach(() => {
  jest.clearAllMocks()
  useServersStore.setState({
    channelsByServer: { s1: ['a', 'b', 'c'].map(channel) },
    layoutByServer: { s1: { categories: [{ id: 'k1', name: 'Jogos', position: 0 }, { id: 'k2', name: 'Voz', position: 1 }], channels: [place('a', null, 0), place('b', null, 1), place('c', 'k1', 0)], revision: 'r' } }
  })
})

describe('mover canais pelo menu', () => {
  it('o primeiro só desce; descer troca com o vizinho', async () => {
    await render(<ChannelMoveItems serverId="s1" channelId="a" />)
    expect(screen.queryByRole('menuitem', { name: 'Mover para cima' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Mover para baixo' }))
    expect(saved().channels).toEqual(['-:b', '-:a', 'k1:c'])
  })

  it('leva o canal para outra categoria e o solta', async () => {
    await render(<ChannelCategoryField serverId="s1" channelId="c" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mover para categoria: Jogos' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Voz' }))
    expect(saved().channels).toEqual(['-:a', '-:b', 'k2:c'])
  })

  it('Organizar canais abre a tela de arrastar', async () => {
    await render(<OrganizeItem serverId="s1" />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Organizar canais' }))
    expect(mockPush).toHaveBeenCalledWith('/servidor/s1/organizar')
  })

  it('sobe a categoria', async () => {
    await render(<CategoryMoveItems serverId="s1" categoryId="k2" />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Mover para cima' }))
    expect(saved().categories).toEqual(['k2', 'k1'])
  })
})
