import { useAuthStore, type User } from '../../auth/store/authStore'
import * as api from '../api/review'
import { testHosted } from '../lib/pluginFixture'
import { reviewStat, usePluginReviewStore } from './pluginReviewStore'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../api/review')

const review = usePluginReviewStore.getState
const report = (id: string, plugin_id: string): api.PluginReport => ({ id, plugin_id }) as api.PluginReport

beforeEach(() => {
  jest.resetAllMocks()
  useAuthStore.setState({ user: { id: 'u1' } as User })
})

describe('fila do time', () => {
  it('carrega, resolve as denúncias do mesmo plugin, decide e recarrega; falha mantém o que tinha', async () => {
    jest
      .mocked(api.fetchReviewQueue)
      .mockResolvedValueOnce({ pending: [testHosted()], reports: [report('r1', 'a'), report('r2', 'b')] })
      .mockResolvedValueOnce({ pending: [], reports: [] })
      .mockRejectedValueOnce(new Error('x'))
    await review().load()
    await review().resolveReports('a')
    expect(review().reports.map((r) => r.id)).toEqual(['r2'])
    await review().decide('a', { status: 'approved', version: 1 })
    expect(review().pending).toEqual([])
    await review().load()
    expect(review()).toMatchObject({ failed: true, busy: false, pending: [] })
  })

  it('decisão recusada também recarrega: o cartão mostra a versão nova', async () => {
    jest.mocked(api.reviewPlugin).mockRejectedValue(new Error('version_changed'))
    jest.mocked(api.fetchReviewQueue).mockResolvedValue({ pending: [testHosted({ review_version: 9 })], reports: [] })
    await expect(review().decide('a', { status: 'approved', version: 1 })).rejects.toThrow()
    expect(review().pending?.[0].review_version).toBe(9)
  })

  it('trocou de conta: nada fica, nem a resposta que ainda vinha', async () => {
    let answer = (_: api.ReviewQueue): void => {}
    jest.mocked(api.fetchReviewQueue).mockReturnValue(new Promise((r) => (answer = r)))
    const loading = review().load()
    useAuthStore.setState({ user: { id: 'u2' } as User })
    answer({ pending: [testHosted()], reports: [] })
    await loading
    expect(review()).toMatchObject({ pending: null, busy: false })
  })

  it.each([
    [null, 0, null],
    [[], 0, '0 esperando'],
    [[testHosted()], 1, '1 esperando, 1 denúncia'],
    [[testHosted(), testHosted()], 2, '2 esperando, 2 denúncias']
  ])('cartão da área do time', (pending, reports, text) => expect(reviewStat(pending, reports)).toBe(text))
})
