import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  fetchUnseenGifts: vi.fn(),
  markGiftsSeen: vi.fn()
}))

import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import {
  CREDITS_BALANCE,
  CREDITS_GIFT,
  fetchUnseenGifts,
  markGiftsSeen,
  type CreditsEntry
} from '../api/creditos'
import { reloadGiftsOnReconnect } from './presentesReconnect'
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
  vi.mocked(fetchUnseenGifts).mockReset().mockResolvedValue([])
  vi.mocked(markGiftsSeen).mockReset().mockResolvedValue(undefined)
})

describe('presentesStore', () => {
  it('ao abrir o app, os presentes não vistos', async () => {
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(2), gift(1)])
    await st().load()
    expect(st().gifts.map((g) => g.id)).toEqual([2, 1])
  })

  it('sem rede (ou servidor antigo), nada aparece', async () => {
    vi.mocked(fetchUnseenGifts).mockRejectedValue(new Error('404'))
    await st().load()
    expect(st().gifts).toEqual([])
  })

  it('o aviso do WS entra na mesma janela, sem repetir', async () => {
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    st().handleWsEvent({ type: CREDITS_BALANCE, payload: { balance_cents: 100 } })
    expect(st().gifts.map((g) => g.id)).toEqual([2, 1])
  })

  it('fechar marca os presentes mostrados como vistos e some', async () => {
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(2), gift(1)])
    await st().load()
    await st().dismiss()
    expect(markGiftsSeen).toHaveBeenCalledWith([2, 1])
    expect(st().gifts).toEqual([])
  })

  it('um presente que chega enquanto marca fica para a próxima janela', async () => {
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    let finish: () => void = () => {}
    vi.mocked(markGiftsSeen).mockReturnValueOnce(new Promise((ok) => (finish = () => ok())))
    const closing = st().dismiss()
    st().handleWsEvent({ type: CREDITS_GIFT, payload: gift(2) })
    finish()
    await closing
    expect(markGiftsSeen).toHaveBeenCalledWith([1])
    expect(st().gifts.map((g) => g.id)).toEqual([2])
  })

  it('falha ao marcar: some mesmo assim (volta na próxima abertura)', async () => {
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    vi.mocked(markGiftsSeen).mockRejectedValueOnce(new Error('offline'))
    await st().dismiss()
    expect(st().gifts).toEqual([])
  })

  it('"Ver meus créditos": marca como vistos e abre Configurações → Créditos', async () => {
    useSettingsStore.setState({ open: false, section: 'account', dirty: false })
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(1)])
    await st().load()
    st().seeCredits()
    expect(useSettingsStore.getState()).toMatchObject({ open: true, section: 'creditos' })
    await flush()
    expect(markGiftsSeen).toHaveBeenCalledWith([1])
    expect(st().gifts).toEqual([])
  })

  it('sem presentes, fechar não chama o servidor', async () => {
    await st().dismiss()
    expect(markGiftsSeen).not.toHaveBeenCalled()
  })
})

describe('reloadGiftsOnReconnect', () => {
  const ws = (e: Parameters<ReturnType<typeof useConnectionStore.getState>['wsEvent']>[0]): void =>
    useConnectionStore.getState().wsEvent(e)

  beforeEach(() => {
    ws({ type: 'connect' })
    ws({ type: 'open' })
  })
  afterEach(() => ws({ type: 'stop' }))

  it('o WS voltou de uma queda: busca os não vistos de novo', async () => {
    const stop = reloadGiftsOnReconnect()
    vi.mocked(fetchUnseenGifts).mockResolvedValue([gift(5)])
    ws({ type: 'lost', planned: false, attempt: 1 })
    expect(fetchUnseenGifts).not.toHaveBeenCalled()
    ws({ type: 'open' })
    await flush()
    expect(fetchUnseenGifts).toHaveBeenCalledTimes(1)
    expect(st().gifts.map((g) => g.id)).toEqual([5])
    stop()
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    expect(fetchUnseenGifts).toHaveBeenCalledTimes(1)
  })
})
