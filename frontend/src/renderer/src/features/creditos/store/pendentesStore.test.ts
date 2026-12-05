import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/creditos', async (orig) => ({
  ...(await orig<typeof import('../api/creditos')>()),
  cancelTopUp: vi.fn(),
  fetchCredits: vi.fn()
}))

import { ApiError } from '../../../shared/api/client'
import { cancelTopUp, fetchCredits, type CreditsView, type TopUp } from '../api/creditos'
import { usePendentesStore } from './pendentesStore'

const topUp: TopUp = {
  id: 'p1',
  provider: 'stripe_pix',
  amount_cents: 2500,
  status: 'expired',
  reason: 'canceled',
  method: 'pix',
  url: '',
  expires_at: '2026-12-05T12:30:00Z',
  created_at: '2026-12-05T12:00:00Z'
}

const view = { pending: [] } as unknown as CreditsView
const st = (): ReturnType<typeof usePendentesStore.getState> => usePendentesStore.getState()

beforeEach(() => {
  st().dismiss()
  vi.mocked(cancelTopUp).mockReset().mockResolvedValue(topUp)
  vi.mocked(fetchCredits).mockReset().mockResolvedValue(view)
})

describe('pendentesStore', () => {
  it('Cancelar pede confirmação antes de chamar o servidor', () => {
    st().ask('p1')
    expect(st()).toMatchObject({ confirming: 'p1', busy: false, error: null })
    expect(cancelTopUp).not.toHaveBeenCalled()
  })

  it('confirmar cancela, atualiza a lista e não mostra mais nada', async () => {
    st().ask('p1')
    await st().cancel()
    expect(cancelTopUp).toHaveBeenCalledWith('p1')
    expect(fetchCredits).toHaveBeenCalled()
    expect(st()).toMatchObject({ confirming: null, busy: false, error: null })
  })

  it('falha mostra o erro e deixa tentar de novo', async () => {
    vi.mocked(cancelTopUp).mockRejectedValue(new ApiError(500, 'x'))
    st().ask('p1')
    await st().cancel()
    expect(st()).toMatchObject({
      confirming: 'p1',
      busy: false,
      error: 'Não deu para cancelar agora. Tente de novo em instantes.'
    })
  })

  it('"Voltar" desiste sem cancelar; sem confirmação aberta, cancelar não faz nada', async () => {
    st().ask('p1')
    st().dismiss()
    await st().cancel()
    expect(st().confirming).toBeNull()
    expect(cancelTopUp).not.toHaveBeenCalled()
  })

  it('não cancela duas vezes no mesmo clique duplo', async () => {
    st().ask('p1')
    await Promise.all([st().cancel(), st().cancel()])
    expect(cancelTopUp).toHaveBeenCalledTimes(1)
  })
})
