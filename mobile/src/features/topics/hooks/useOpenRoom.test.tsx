import { renderHook } from '@testing-library/react-native'
import { topicFixture } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { useOpenRoom } from './useOpenRoom'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))

describe('useOpenRoom', () => {
  it('tópico da lista de arquivados, que o store não conhece, abre com o servidor e o canal dele', async () => {
    useTopicsStore.getState().reset()
    const { result } = await renderHook(() => useOpenRoom())
    result.current.openTopic(topicFixture())
    expect(mockPush.mock.calls[0][0].params).toEqual({ topicId: 't1', name: 'Raid de sábado', serverId: 's1', parentId: 'c1' })
  })
})
