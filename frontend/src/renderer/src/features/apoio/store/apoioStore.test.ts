import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/apoio', async (orig) => ({
  ...(await orig<typeof import('../api/apoio')>()),
  fetchApoio: vi.fn(),
  createDonation: vi.fn(),
  fetchDonation: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import { createDonation, fetchApoio, fetchDonation, type ApoioCharge, type ApoioView } from '../api/apoio'
import { useApoioStore } from './apoioStore'

const view: ApoioView = {
  open: true,
  closed: false,
  ends_at: '2026-12-31T23:59:00-03:00',
  top: [{ user_id: 'bia', username: 'bia', display_name: 'Bia', avatar_url: '', position: 1 }],
  my_position: 0,
  my_total_cents: 0,
  can_donate: true,
  blocked: ''
}

const charge: ApoioCharge = {
  id: 'd1',
  amount_cents: 2500,
  qr_code: '000201',
  qr_base64: 'iVBOR',
  expires_at: '2026-12-10T12:30:00Z',
  status: 'pending',
  position: 0
}

beforeEach(() => {
  useApoioStore.getState().reset()
  vi.mocked(fetchApoio).mockReset().mockResolvedValue(view)
  vi.mocked(createDonation).mockReset().mockResolvedValue(charge)
  vi.mocked(fetchDonation).mockReset()
})

describe('apoioStore', () => {
  it('carrega a campanha', async () => {
    await useApoioStore.getState().load()
    expect(useApoioStore.getState().view).toEqual(view)
  })

  it('doar abre o passo do Pix', async () => {
    await useApoioStore.getState().donate(2500)
    expect(createDonation).toHaveBeenCalledWith(2500)
    const s = useApoioStore.getState()
    expect(s.step).toBe('pix')
    expect(s.charge).toEqual(charge)
  })

  it('erro ao doar fica no passo do valor com a mensagem', async () => {
    vi.mocked(createDonation).mockRejectedValue(new ApiError(429, 'x', 'too_many_pending'))
    await useApoioStore.getState().donate(2500)
    const s = useApoioStore.getState()
    expect(s.step).toBe('amount')
    expect(s.error).toBe('Você já tem 3 Pix esperando pagamento. Pague um ou espere eles vencerem.')
  })

  it('apoio:paid da cobrança aberta mostra "Recebido" e recarrega', async () => {
    await useApoioStore.getState().donate(2500)
    useApoioStore.getState().handleWsEvent({ type: 'apoio:paid', payload: { id: 'd1', position: 4 } })
    const s = useApoioStore.getState()
    expect(s.step).toBe('paid')
    expect(s.paidPosition).toBe(4)
    expect(fetchApoio).toHaveBeenCalled()
  })

  it('apoio:paid de outra cobrança não muda o passo', async () => {
    await useApoioStore.getState().donate(2500)
    useApoioStore.getState().handleWsEvent({ type: 'apoio:paid', payload: { id: 'outra', position: 1 } })
    expect(useApoioStore.getState().step).toBe('pix')
  })

  it('apoio:update troca só o ranking e mantém a minha soma', async () => {
    vi.mocked(fetchApoio).mockResolvedValue({ ...view, my_total_cents: 2500, my_position: 1 })
    await useApoioStore.getState().load()
    const top = [{ user_id: 'cid', username: 'cid', display_name: 'Cid', avatar_url: '', position: 1 }]
    useApoioStore.getState().handleWsEvent({ type: 'apoio:update', payload: { top } })
    const s = useApoioStore.getState()
    expect(s.view?.top).toEqual(top)
    expect(s.view?.my_total_cents).toBe(2500)
  })

  it('consulta pendente que voltou aprovada mostra "Recebido"', async () => {
    await useApoioStore.getState().donate(2500)
    vi.mocked(fetchDonation).mockResolvedValue({ ...charge, status: 'approved', position: 2 })
    await useApoioStore.getState().poll()
    expect(useApoioStore.getState().step).toBe('paid')
    expect(useApoioStore.getState().paidPosition).toBe(2)
  })

  it('Pix vencido volta para escolher o valor', async () => {
    await useApoioStore.getState().donate(2500)
    vi.mocked(fetchDonation).mockResolvedValue({ ...charge, status: 'expired' })
    await useApoioStore.getState().poll()
    expect(useApoioStore.getState().step).toBe('amount')
    expect(useApoioStore.getState().error).toBe('O Pix venceu. Gere outro para apoiar.')
  })

  it('fechar volta ao começo', async () => {
    await useApoioStore.getState().donate(2500)
    useApoioStore.getState().hide()
    const s = useApoioStore.getState()
    expect(s.open).toBe(false)
    expect(s.step).toBe('amount')
    expect(s.charge).toBeNull()
  })
})
