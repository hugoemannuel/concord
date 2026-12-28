
jest.mock('../api/tokens', () => ({
  fetchTokens: jest.fn(),
  createToken: jest.fn(),
  deleteToken: jest.fn()
}))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { createToken, deleteToken, fetchTokens, type PersonalToken } from '../api/tokens'
import { useAuthStore } from '../../auth/store/authStore'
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
  jest.mocked(fetchTokens)
    .mockReset()
    .mockResolvedValue({ tokens: [backup], scopes, max: 25 })
  jest.mocked(createToken).mockReset().mockResolvedValue({ token: 'sp_segredo', credential: robo })
  jest.mocked(deleteToken).mockReset().mockResolvedValue(undefined)
  jest.mocked(showToast).mockClear()
  await st().load()
})

describe('tokens pessoais', () => {
  it('trocou de conta: a lista da anterior sai da memória', () => {
    useAuthStore.setState({ user: { id: 'outra' } as never })
    expect(st()).toMatchObject({ status: 'loading', tokens: [], max: 0 })
  })

  it('carrega a lista, as permissões e o limite', () => {
    expect(st()).toMatchObject({ status: 'ready', tokens: [backup], permissions: scopes, max: 25 })
  })

  it('falhou: erro, sem a lista da conta anterior', async () => {
    jest.mocked(fetchTokens).mockRejectedValue(new TypeError('Failed to fetch'))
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
    jest.mocked(createToken).mockRejectedValueOnce(
      new ApiError(409, 'você chegou ao limite de tokens; apague um para criar outro')
    )
    expect(await st().create(DRAFT)).toEqual({
      ok: false,
      error: 'Você chegou ao limite de tokens; apague um para criar outro.'
    })
    jest.mocked(createToken).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await st().create(DRAFT)).toEqual({
      ok: false,
      error: 'Não deu para criar o token. Confira a internet e tente de novo.'
    })
    expect(st().tokens).toEqual([backup])
  })

  it('apagar: some quando o servidor confirma (ou se já não existia)', async () => {
    jest.mocked(deleteToken).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await st().remove('t1')
    expect(st().tokens).toEqual([backup])
    expect(showToast).toHaveBeenCalledWith('Não deu para apagar. Tente de novo.', 'error')
    jest.mocked(deleteToken).mockRejectedValueOnce(new ApiError(404, 'token não encontrado'))
    await st().remove('t1')
    expect(st().tokens).toEqual([])
  })
})
