import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { listTopics } from '../api/topics'
import { topicFixture } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { TopicsButton } from './TopicsButton'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/topics', () => ({ listTopics: jest.fn(), createTopic: jest.fn() }))

const channel = (over = {}) => ({ id: 'c1', server_id: 's1', name: 'geral', type: 'text', created_by: 'x', created_at: '', updated_at: '', ...over })
const fresh = () => new Date().toISOString()
const setChannel = (over = {}) => useServersStore.setState({ channelsByServer: { s1: [channel(over)] } } as never)
const open = () => fireEvent.press(screen.getByRole('button', { name: 'Tópicos' }))

beforeEach(() => {
  jest.clearAllMocks()
  useTopicsStore.getState().reset()
  setChannel()
})

describe('TopicsButton', () => {
  it('lista os ativos em páginas; tocar abre o tópico', async () => {
    jest.mocked(listTopics).mockResolvedValueOnce({ topics: [topicFixture({ last_activity_at: fresh() })], next_cursor: 'p2' })
    jest.mocked(listTopics).mockResolvedValueOnce({ topics: [topicFixture({ id: 't2', name: 'Build', last_activity_at: fresh() })] })
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate />)
    await open()
    await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais' }))
    expect(listTopics).toHaveBeenLastCalledWith('c1', 'active', 'p2')
    await fireEvent.press(await screen.findByRole('button', { name: 'Build' }))
    expect(mockPush.mock.calls[0][0].params.topicId).toBe('t2')
    expect(screen.queryByRole('tab', { name: 'Ativos' })).toBeNull()
  })

  it('arquivados numa aba; sem nenhum, diz que não há', async () => {
    jest.mocked(listTopics).mockResolvedValue({ topics: [] })
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate />)
    await open()
    expect(await screen.findByText('Nenhum tópico ativo neste canal.')).toBeOnTheScreen()
    jest.mocked(listTopics).mockResolvedValue({ topics: [topicFixture({ archived: true })] })
    await fireEvent.press(screen.getByRole('tab', { name: 'Arquivados' }))
    expect(await screen.findByRole('button', { name: 'Raid de sábado' })).toBeOnTheScreen()
  })

  it('tópico criado ou apagado com a lista aberta entra e sai sozinho', async () => {
    jest.mocked(listTopics).mockResolvedValue({ topics: [] })
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate />)
    await open()
    await screen.findByText('Nenhum tópico ativo neste canal.')
    await act(async () => useTopicsStore.getState().put(topicFixture({ last_activity_at: fresh() })))
    expect(screen.getByRole('button', { name: 'Raid de sábado' })).toBeOnTheScreen()
    await act(async () => useTopicsStore.getState().remove('t1'))
    expect(screen.queryByRole('button', { name: 'Raid de sábado' })).toBeNull()
  })

  it('falhou ao carregar: tentar de novo', async () => {
    jest.mocked(listTopics).mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce({ topics: [] })
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate={false} />)
    await open()
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nenhum tópico ativo neste canal.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Criar tópico' })).toBeNull()
  })

  it('Criar tópico abre o formulário', async () => {
    jest.mocked(listTopics).mockResolvedValue({ topics: [] })
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate />)
    await open()
    await fireEvent.press(await screen.findByRole('button', { name: 'Criar tópico' }))
    expect(screen.getByLabelText('Nome do tópico')).toBeOnTheScreen()
  })

  it.each([
    ['canal de voz', { type: 'voice' }],
    ['canal de sistema', { is_system: true }]
  ])('%s não tem tópicos', async (_name, over) => {
    setChannel(over)
    await render(<TopicsButton serverId="s1" channelId="c1" canCreate />)
    expect(screen.queryByRole('button', { name: 'Tópicos' })).toBeNull()
  })
})
