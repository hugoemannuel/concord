
jest.mock('../api/creditos', () => ({
  ...jest.requireActual('../api/creditos'),
  fetchUnseenGifts: jest.fn(),
  markGiftsSeen: jest.fn()
}))

import {
  CREDITS_BALANCE,
  CREDITS_GIFT,
  fetchUnseenGifts,
  markGiftsSeen,
  type CreditsEntry
} from '../api/creditos'
import { usePresentesStore } from './presentesStore'

const gift = (id: number): CreditsEntry => ({
  id,
  kind: 'transferencia_recebida',
  amount_cents: 1000,
  method: '',
  description: '',
  created_at: '2026-12-03T15:00:00Z',
  peer: { id: 'u2', username: 'bia', display_name: 'Bia' },
  message: ''
})

const st = (): ReturnType<typeof usePresentesStore.getState> => usePresentesStore.getState()
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  st().reset()
  jest.mocked(fetchUnseenGifts).mockReset().mockResolvedValue([])
  jest.mocked(markGiftsSeen).mockReset().mockResolvedValue(undefined)
})

describe('presentesStore', () => {
  it('ao abrir o app, os presentes não vistos', async () => {
    jest.mocked(fetchUnseenGifts).mockResolvedValue([gift(2), gift(1)])
    await st().load()
    expect(st().gifts.map((g) => g.id)).toEqual([2, 1])
  })

  it('sem rede (ou servidor antigo), nada aparece', async () => {
    jest.mocked(fetchUnseenGifts).mockRejectedValue(new Error('404'))
    await st().load()
    expect(st().gifts).toEqual([])
  })

  it('o aviso do WS entra na mesma janela, sem repetir', async () => {
    jest.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    st().handleWsEvent({ type: CREDITS_BALANCE, payload: { balance_cents: 100 } })
    expect(st().gifts.map((g) => g.id)).toEqual([2, 1])
  })

  it('fechar marca os presentes mostrados como vistos e some', async () => {
    jest.mocked(fetchUnseenGifts).mockResolvedValue([gift(2), gift(1)])
    await st().load()
    await st().dismiss()
    expect(markGiftsSeen).toHaveBeenCalledWith([2, 1])
    expect(st().gifts).toEqual([])
  })

  it('um presente que chega enquanto marca fica para a próxima janela', async () => {
    jest.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    let finish: () => void = () => {}
    jest.mocked(markGiftsSeen).mockReturnValueOnce(new Promise((ok) => (finish = () => ok())))
    const closing = st().dismiss()
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    finish()
    await closing
    expect(markGiftsSeen).toHaveBeenCalledWith([1])
    expect(st().gifts.map((g) => g.id)).toEqual([2])
  })

  it('falha ao marcar: some mesmo assim (volta na próxima abertura)', async () => {
    jest.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    jest.mocked(markGiftsSeen).mockRejectedValueOnce(new Error('offline'))
    await st().dismiss()
    expect(st().gifts).toEqual([])
  })

  it('sem presentes, fechar não chama o servidor', async () => {
    await st().dismiss()
    expect(markGiftsSeen).not.toHaveBeenCalled()
  })
})
