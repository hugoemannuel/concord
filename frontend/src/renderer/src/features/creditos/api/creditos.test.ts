import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import {
  cancelTopUp,
  createTopUp,
  createTransfer,
  fetchCoins,
  fetchEntries,
  fetchTopUp
} from './creditos'

beforeEach(() => vi.mocked(request).mockReset())

describe('api de créditos', () => {
  it('extrato: do começo sem "antes"; depois, com o último id', async () => {
    vi.mocked(request).mockResolvedValue({ entries: null })
    expect(await fetchEntries(0)).toEqual([])
    expect(request).toHaveBeenLastCalledWith('/creditos/lancamentos')
    await fetchEntries(41)
    expect(request).toHaveBeenLastCalledWith('/creditos/lancamentos?antes=41')
  })

  it('moedas: lista vazia quando o servidor manda null', async () => {
    vi.mocked(request).mockResolvedValue({ coins: null })
    expect(await fetchCoins()).toEqual([])
    expect(request).toHaveBeenCalledWith('/creditos/cripto/moedas')
  })

  it('cria a recarga com o corpo pinado no plano e consulta pelo id', async () => {
    vi.mocked(request).mockResolvedValue({})
    await createTopUp({ amount_cents: 1000, method: 'pix' })
    expect(request).toHaveBeenLastCalledWith('/creditos/recargas', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: 1000, method: 'pix' })
    })
    await fetchTopUp('a/b')
    expect(request).toHaveBeenLastCalledWith('/creditos/recargas/a%2Fb')
  })

  it('cancela a recarga pelo id', async () => {
    vi.mocked(request).mockResolvedValue({})
    await cancelTopUp('a/b')
    expect(request).toHaveBeenLastCalledWith('/creditos/recargas/a%2Fb/cancelar', {
      method: 'POST'
    })
  })

  it('a compra de presente leva o gift_to', async () => {
    vi.mocked(request).mockResolvedValue({})
    await createTopUp({ amount_cents: 1000, method: 'card', gift_to: 'u2' })
    expect(request).toHaveBeenLastCalledWith('/creditos/recargas', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: 1000, method: 'card', gift_to: 'u2' })
    })
  })

  it('envia pontos do saldo com o corpo de antes (amigo, centavos, mensagem e chave)', async () => {
    vi.mocked(request).mockResolvedValue({})
    const input = { to_user_id: 'u2', amount_cents: 1000, message: 'valeu', key: 'chave-0001' }
    await createTransfer(input)
    expect(request).toHaveBeenLastCalledWith('/creditos/transferencias', {
      method: 'POST',
      body: JSON.stringify(input)
    })
  })
})
