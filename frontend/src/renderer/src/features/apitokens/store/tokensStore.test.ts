import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/tokens', () => ({
  fetchTokens: vi.fn(),
  createToken: vi.fn(),
  deleteToken: vi.fn()
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: vi.fn() } }))

import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { createToken, deleteToken, fetchTokens, type PersonalToken } from '../api/tokens'
import { useTokensStore } from './tokensStore'

const backup: PersonalToken = {
  id: 't1',
  name: 'Backup',
  scopes: ['perfil.ler'],
  created_at: '2026-12-20T10:00:00Z'
}
const robo: PersonalToken = { ...backup, id: 't2', name: 'Robô' }
const scopes = [{ id: 'perfil.ler', summary: 'Ver o seu perfil' }]
const DRAFT = { name: ' Robô ', scopes: ['perfil.ler'], expiresInDays: 90 }

const st = (): ReturnType<typeof useTokensStore.getState> => useTokensStore.getState()

beforeEach(async () => {
  vi.mocked(fetchTokens)
    .mockReset()
    .mockResolvedValue({ tokens: [backup], scopes, max: 25 })
  vi.mocked(createToken).mockReset().mockResolvedValue({ token: 'sp_segredo', credential: robo })
  vi.mocked(deleteToken).mockReset().mockResolvedValue(undefined)
  vi.mocked(showToast.error).mockClear()
  await st().load()
})

describe('tokens pessoais', () => {
  it('carrega a lista, as permissões e o limite', () => {
    expect(st()).toMatchObject({ status: 'ready', tokens: [backup], permissions: scopes, max: 25 })
  })

  it('falhou: erro, sem a lista da conta anterior', async () => {
    vi.mocked(fetchTokens).mockRejectedValue(new TypeError('Failed to fetch'))
    await st().load()
    expect(st()).toMatchObject({ status: 'error', tokens: [] })
  })

  it('criar devolve o token só para quem chamou: ele não fica no store', async () => {
    expect(await st().create(DRAFT)).toEqual({ ok: true, token: 'sp_segredo' })
    expect(createToken).toHaveBeenCalledWith({
      name: 'Robô',
      scopes: ['perfil.ler'],
      expires_in_days: 90
    })
    expect(st().tokens).toEqual([robo, backup])
    expect(JSON.stringify(st())).not.toContain('sp_segredo')
  })

  it('no limite ou sem rede: a frase para a tela, e a lista igual', async () => {
    vi.mocked(createToken).mockRejectedValueOnce(
      new ApiError(409, 'você chegou ao limite de tokens; apague um para criar outro')
    )
    expect(await st().create(DRAFT)).toEqual({
      ok: false,
      error: 'Você chegou ao limite de tokens; apague um para criar outro.'
    })
    vi.mocked(createToken).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await st().create(DRAFT)).toEqual({
      ok: false,
      error: 'Não deu para criar o token. Confira a internet e tente de novo.'
    })
    expect(st().tokens).toEqual([backup])
  })

  it('apagar: some quando o servidor confirma (ou se já não existia)', async () => {
    vi.mocked(deleteToken).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await st().remove('t1')
    expect(st().tokens).toEqual([backup])
    expect(showToast.error).toHaveBeenCalledWith('Não deu para apagar. Tente de novo.')
    vi.mocked(deleteToken).mockRejectedValueOnce(new ApiError(404, 'token não encontrado'))
    await st().remove('t1')
    expect(st().tokens).toEqual([])
  })
})
