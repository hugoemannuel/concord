import { fireEvent, render, screen } from '@testing-library/react-native'
import { topicFixture } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { TopicCard } from './TopicCard'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))

describe('TopicCard', () => {
  it('mostra nome, mensagens e atividade; tocar abre o tópico', async () => {
    useTopicsStore.getState().put(topicFixture())
    const topic = topicFixture({ last_activity_at: new Date(Date.now() - 5 * 60_000).toISOString() })
    await render(<TopicCard topic={topic} />)
    expect(screen.getByText('3 mensagens · há 5 min')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tópico Raid de sábado, 3 mensagens · há 5 min' }))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/topico/[topicId]', params: { topicId: 't1', name: 'Raid de sábado', serverId: 's1', parentId: 'c1' } })
    useTopicsStore.getState().reset()
  })
})
