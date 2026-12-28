import { renderHook } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { deleteDotaAccount, fetchDotaAccount, saveDotaAccount, type DotaAccountView } from '../api/dota'
import { saveCS2Account } from '../api/cs2'
import { saveRiotAccount } from '../../riot/api/riot'
import { resetGameAccounts, useCS2Store, useDotaStore, useGameAccountsEnabled, useRiotStore } from './contasDeJogo'

jest.mock('../api/dota', () => ({ fetchDotaAccount: jest.fn(), saveDotaAccount: jest.fn(), deleteDotaAccount: jest.fn() }))
jest.mock('../api/cs2', () => ({ fetchCS2Account: jest.fn(), saveCS2Account: jest.fn(), deleteCS2Account: jest.fn() }))
jest.mock('../../riot/api/riot', () => ({ fetchRiotAccount: jest.fn(), saveRiotAccount: jest.fn(), deleteRiotAccount: jest.fn() }))

const view: DotaAccountView = { enabled: true, linked: false, account_id: 0, name: '' }
const linked: DotaAccountView = { ...view, linked: true, account_id: 86745912, name: 'Tenacious' }
const st = (): ReturnType<typeof useDotaStore.getState> => useDotaStore.getState()

beforeEach(() => {
  jest.resetAllMocks()
  resetGameAccounts()
})

it('carrega; sem rede fica com o que tinha', async () => {
  jest.mocked(fetchDotaAccount).mockResolvedValueOnce(view).mockRejectedValueOnce(new Error('rede'))
  await st().load()
  await st().load()
  expect(st()).toMatchObject({ view, failed: true })
})

it('salvar confere o formato antes e manda o texto limpo', async () => {
  expect(await st().save('nome')).toBe(false)
  expect(st().error).toBe('Use o Friend ID do Dota (só números) ou o SteamID64.')
  expect(saveDotaAccount).not.toHaveBeenCalled()
  jest.mocked(saveDotaAccount).mockResolvedValue(linked)
  expect(await st().save(' 86745912 ')).toBe(true)
  expect(saveDotaAccount).toHaveBeenCalledWith('86745912')
  expect(st()).toMatchObject({ view: linked, error: null, busy: false })
})

it('erro do servidor vira o texto do código', async () => {
  jest.mocked(saveDotaAccount).mockRejectedValue(new ApiError(404, 'x', 'dota_not_found'))
  expect(await st().save('123')).toBe(false)
  expect(st()).toMatchObject({ error: 'A OpenDota não achou essa conta.', busy: false })
})

it('desvincular e sair esquecem a conta', async () => {
  jest.mocked(deleteDotaAccount).mockResolvedValue(view)
  useDotaStore.setState({ view: linked })
  expect(await st().unlink()).toBe(true)
  expect(st().view).toEqual(view)
  resetGameAccounts()
  expect(st().view).toBeNull()
})

it('CS2 e Riot: cada um com o seu formato', async () => {
  expect(await useCS2Store.getState().save('com espaço')).toBe(false)
  expect(useCS2Store.getState().error).toBe('Confira o nickname da FACEIT (letras, números, - ou _).')
  jest.mocked(saveCS2Account).mockResolvedValue({ enabled: true, linked: true, nickname: 's1mple' })
  expect(await useCS2Store.getState().save(' s1mple ')).toBe(true)
  expect(saveCS2Account).toHaveBeenCalledWith('s1mple')
  expect(await useRiotStore.getState().save('Mugis', 'br1')).toBe(false)
  expect(useRiotStore.getState().error).toBe('Use o formato nome#tag, como Mugis#BR1.')
  jest.mocked(saveRiotAccount).mockResolvedValue({ enabled: true, linked: true, riot_id: 'Mugis#BR1', platform: 'br1', platforms: ['br1'] })
  expect(await useRiotStore.getState().save('Mugis # BR1', 'br1')).toBe(true)
  expect(saveRiotAccount).toHaveBeenCalledWith('Mugis#BR1', 'br1')
})

it.each([
  ['nenhuma', () => {}, false],
  ['a do Dota 2', () => useDotaStore.setState({ view }), true],
  ['a do CS2', () => useCS2Store.setState({ view: { enabled: true, linked: false, nickname: '' } }), true],
  ['a da Riot', () => useRiotStore.setState({ view: { enabled: true, linked: false, riot_id: '', platform: '', platforms: [] } }), true]
])('a seção aparece com qualquer integração ligada: %s', async (_name, arrange, expected) => {
  arrange()
  const { result } = await renderHook(() => useGameAccountsEnabled())
  expect(result.current).toBe(expected)
})
