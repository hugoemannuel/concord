import { renderHook } from '@testing-library/react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { useViewOnceAllowed } from './useViewOnceAllowed'

const channel = (over = {}) => ({ id: 'c1', server_id: 's1', name: 'geral', type: 'text' as const, created_by: 'x', created_at: '', updated_at: '', ...over })

describe('useViewOnceAllowed', () => {
  it('DM sempre; canal só com a opção ligada', async () => {
    useServersStore.setState({ channelsByServer: { s1: [channel()] } })
    expect((await renderHook(() => useViewOnceAllowed('conversation:d1'))).result.current).toBe(true)
    expect((await renderHook(() => useViewOnceAllowed('channel:c1', 's1'))).result.current).toBe(false)
    useServersStore.setState({ channelsByServer: { s1: [channel({ allow_view_once: true })] } })
    expect((await renderHook(() => useViewOnceAllowed('channel:c1', 's1'))).result.current).toBe(true)
  })
})
