import { useToastStore } from '../../../shared/store/toastStore'
import { saveCategoryLayout } from '../api/categories'
import type { ChannelLayout } from '../api/channels'
import { useServersStore } from '../store/serversStore'
import { saveChannelLayout } from './saveChannelLayout'

jest.mock('../api/categories', () => ({ saveCategoryLayout: jest.fn() }))

const layout = (ids: string[], revision = 'r1'): ChannelLayout => ({ categories: [], channels: ids.map((channel_id, position) => ({ channel_id, category_id: null, position })), revision })
const shown = (): string[] | undefined => useServersStore.getState().layoutByServer.s1?.channels.map((c) => c.channel_id)
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('saveChannelLayout', () => {
  const loadChannels = jest.fn().mockResolvedValue(undefined)
  beforeEach(() => {
    jest.clearAllMocks()
    useToastStore.setState({ current: null })
    useServersStore.setState({ layoutByServer: { s1: layout(['a', 'b', 'c']) }, loadChannels })
  })

  it('muda na hora; duas mudanças seguidas usam a revisão que o servidor devolveu', async () => {
    jest.mocked(saveCategoryLayout).mockResolvedValueOnce({ revision: 'r2' }).mockResolvedValueOnce({ revision: 'r3' })
    saveChannelLayout('s1', layout(['b', 'a', 'c']))
    expect(shown()).toEqual(['b', 'a', 'c'])
    await flush()
    // A releitura ainda não voltou: o ponto de volta continua sendo o que o servidor aceitou.
    saveChannelLayout('s1', layout(['b', 'c', 'a']))
    await flush()
    expect(jest.mocked(saveCategoryLayout).mock.calls.map((c) => c[2])).toEqual(['r1', 'r2'])
    expect(loadChannels).toHaveBeenCalledWith('s1')
  })

  it('recusada (outra pessoa mexeu): volta como estava, avisa e relê', async () => {
    jest.mocked(saveCategoryLayout).mockRejectedValueOnce(Object.assign(new Error('x'), { status: 409 }))
    saveChannelLayout('s1', layout(['c', 'b', 'a']))
    await flush()
    expect(shown()).toEqual(['a', 'b', 'c'])
    expect(useToastStore.getState().current?.text).toContain('A lista de canais mudou')
    expect(loadChannels).toHaveBeenCalled()
  })
})
