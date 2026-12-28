import { waitFor } from '@testing-library/react-native'
import { fetchCredits, fetchEntries, type CreditsEntry, type CreditsView } from '../api/creditos'
import { useCreditosStore } from './creditosStore'

jest.mock('../api/creditos', () => ({ ...jest.requireActual('../api/creditos'), fetchCredits: jest.fn(), fetchEntries: jest.fn() }))

const entry: CreditsEntry = { id: 7, kind: 'recarga', amount_cents: 1000, method: 'pix', description: '', created_at: '2026-12-03T12:00:00Z' }

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

const st = (): ReturnType<typeof useCreditosStore.getState> => useCreditosStore.getState()
const page = Array.from({ length: 20 }, (_, i) => ({ ...entry, id: 40 - i }))

beforeEach(() => {
  st().reset()
  jest.mocked(fetchCredits).mockReset().mockResolvedValue(view)
  jest.mocked(fetchEntries).mockReset().mockResolvedValue([])
})

describe('creditosStore', () => {
  it('load guarda a visão', async () => {
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('load sem rede mantém o que tinha', async () => {
    await st().load()
    jest.mocked(fetchCredits).mockRejectedValue(new Error('offline'))
    await st().load()
    expect(st().view).toEqual(view)
  })

  it('creditos:saldo atualiza o saldo e recarrega a primeira página do extrato', async () => {
    await st().load()
    jest.mocked(fetchEntries).mockResolvedValue([entry])
    st().handleWsEvent({ type: 'creditos:saldo', payload: { balance_cents: 1000 } })
    expect(st().view?.balance_cents).toBe(1000)
    expect(fetchEntries).toHaveBeenCalledWith(0)
    await waitFor(() => expect(st().view?.entries).toEqual([entry]))
  })

  it('palpite:pontos é o mesmo saldo: atualiza e recarrega o extrato', async () => {
    await st().load()
    jest.mocked(fetchEntries).mockResolvedValue([entry])
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 12, balance_cents: 1250 } })
    expect(st().view?.balance_cents).toBe(1250)
    expect(fetchEntries).toHaveBeenCalledWith(0)
    await waitFor(() => expect(st().view?.entries).toEqual([entry]))
  })

  it('palpite:pontos de servidor antigo (sem balance_cents) não mexe no saldo', async () => {
    await st().load()
    const before = st().view?.balance_cents
    st().handleWsEvent({ type: 'palpite:pontos', payload: { points: 12 } })
    expect(st().view?.balance_cents).toBe(before)
    expect(fetchEntries).not.toHaveBeenCalled()
  })

  it('loadMore pede a página antes do último lançamento e anexa', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, entries: page })
    await st().load()
    expect(st().entriesDone).toBe(false)
    jest.mocked(fetchEntries).mockResolvedValue([{ ...entry, id: 3 }])
    await st().loadMore()
    expect(fetchEntries).toHaveBeenCalledWith(21)
    expect(st().view?.entries).toHaveLength(21)
    expect(st().entriesDone).toBe(true)
  })

  it('sem rede na primeira vez marca a falha; a carga boa limpa', async () => {
    jest.mocked(fetchCredits).mockRejectedValueOnce(new Error('offline'))
    await st().load()
    expect(st()).toMatchObject({ view: null, failed: true })
    await st().load()
    expect(st()).toMatchObject({ view, failed: false })
  })

  it('Carregar mais que falha avisa, mantém a lista e deixa tentar de novo', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, entries: page })
    await st().load()
    jest.mocked(fetchEntries).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([{ ...entry, id: 3 }])
    await st().loadMore()
    expect(st()).toMatchObject({ moreFailed: true, loadingMore: false, entriesDone: false })
    expect(st().view?.entries).toHaveLength(20)
    await st().loadMore()
    expect(st().moreFailed).toBe(false)
    expect(st().view?.entries).toHaveLength(21)
  })

  it('a página que chega depois de o extrato ser relido não entra', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, entries: page })
    await st().load()
    let deliver: (list: CreditsEntry[]) => void = () => {}
    jest.mocked(fetchEntries).mockReturnValueOnce(new Promise((done) => { deliver = done }))
    const more = st().loadMore()
    jest.mocked(fetchCredits).mockResolvedValue({ ...view, entries: [entry] })
    await st().load()
    deliver([{ ...entry, id: 3 }])
    await more
    expect(st().view?.entries).toEqual([entry])
  })

  it('aviso de saldo antes da primeira carga busca tudo', async () => {
    st().handleWsEvent({ type: 'creditos:saldo', payload: { balance_cents: 1000 } })
    await waitFor(() => expect(st().view).toEqual(view))
  })
})
