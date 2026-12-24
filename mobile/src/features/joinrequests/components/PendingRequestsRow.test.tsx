import { fireEvent, render, screen } from '@testing-library/react-native'
import { usePendingCountsStore } from '../store/pendingCountsStore'
import { PendingRequestsRow } from './PendingRequestsRow'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../api/joinRequests', () => ({ fetchPendingCounts: jest.fn() }))

describe('PendingRequestsRow', () => {
  it('some sem pedidos; com pedidos, abre direto a seção de responder', async () => {
    usePendingCountsStore.setState({ counts: { s1: 3 } })
    const { rerender } = await render(<PendingRequestsRow serverId="s2" />)
    expect(screen.toJSON()).toBeNull()
    await rerender(<PendingRequestsRow serverId="s1" />)
    await fireEvent.press(screen.getByText('3 pedidos de entrada'))
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/servidor/[serverId]/configuracoes/[secao]', params: { serverId: 's1', secao: 'join-requests' } })
  })
})
