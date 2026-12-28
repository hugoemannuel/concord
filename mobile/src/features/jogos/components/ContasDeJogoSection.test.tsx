import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { deleteRiotAccount, fetchRiotAccount, saveRiotAccount } from '../../riot/api/riot'
import { fetchCS2Account } from '../api/cs2'
import { fetchDotaAccount, saveDotaAccount } from '../api/dota'
import { resetGameAccounts } from '../store/contasDeJogo'
import { ContasDeJogoSection } from './ContasDeJogoSection'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../riot/api/riot', () => ({ fetchRiotAccount: jest.fn(), saveRiotAccount: jest.fn(), deleteRiotAccount: jest.fn() }))
jest.mock('../api/dota', () => ({ fetchDotaAccount: jest.fn(), saveDotaAccount: jest.fn(), deleteDotaAccount: jest.fn() }))
jest.mock('../api/cs2', () => ({ fetchCS2Account: jest.fn(), saveCS2Account: jest.fn(), deleteCS2Account: jest.fn() }))

const riot = { enabled: true, linked: false, riot_id: '', platform: 'br1', platforms: ['br1', 'na1'] }
const dota = { enabled: false, linked: false, account_id: 0, name: '' }
const press = (role: string, name: string): Promise<void> => act(async () => void fireEvent.press(screen.getByRole(role as 'button', { name })))
const type = (label: string, text: string): Promise<void> => act(async () => void fireEvent.changeText(screen.getByLabelText(label), text))

beforeEach(() => {
  jest.clearAllMocks()
  resetGameAccounts()
  jest.mocked(fetchRiotAccount).mockResolvedValue({ ...riot, enabled: false })
  jest.mocked(fetchDotaAccount).mockResolvedValue(dota)
  jest.mocked(fetchCS2Account).mockResolvedValue({ enabled: false, linked: false, nickname: '' })
})

it('Riot: vincula com a região escolhida e desvincula', async () => {
  jest.mocked(fetchRiotAccount).mockResolvedValue(riot)
  jest.mocked(saveRiotAccount).mockResolvedValue({ ...riot, linked: true, riot_id: 'Mugis#BR1', platform: 'na1' })
  jest.mocked(deleteRiotAccount).mockResolvedValue(riot)
  await render(<ContasDeJogoSection />)
  await screen.findByText('League of Legends')
  await type('Riot ID (nome#tag)', 'Mugis#BR1')
  await press('button', 'Região: Brasil (BR)')
  await press('radio', 'América do Norte (NA)')
  await press('button', 'Salvar League of Legends')
  expect(saveRiotAccount).toHaveBeenCalledWith('Mugis#BR1', 'na1')
  expect(screen.getByText('Mugis#BR1')).toBeOnTheScreen()
  await press('button', 'Desvincular League of Legends')
  expect(deleteRiotAccount).toHaveBeenCalled()
})

it('só o Dota 2 ligado: a seção mostra o Dota, e o erro vira texto', async () => {
  jest.mocked(fetchDotaAccount).mockResolvedValue({ ...dota, enabled: true })
  jest.mocked(saveDotaAccount).mockRejectedValue(new ApiError(404, 'x', 'dota_not_found'))
  await render(<ContasDeJogoSection />)
  expect(await screen.findByText('Dota 2')).toBeOnTheScreen()
  expect(screen.queryByText('League of Legends')).toBeNull()
  await type('Friend ID ou SteamID64', '123')
  await press('button', 'Salvar Dota 2')
  expect(screen.getByText('A OpenDota não achou essa conta.')).toBeOnTheScreen()
})

it('só o CS2 ligado: mostra a conta vinculada', async () => {
  jest.mocked(fetchCS2Account).mockResolvedValue({ enabled: true, linked: true, nickname: 's1mple' })
  await render(<ContasDeJogoSection />)
  expect(await screen.findByText('Counter-Strike 2')).toBeOnTheScreen()
  expect(screen.getByText('s1mple')).toBeOnTheScreen()
})

it('sem rede: avisa e tenta de novo; tudo desligado: diz isso', async () => {
  jest.mocked(fetchDotaAccount).mockRejectedValueOnce(new Error('offline'))
  await render(<ContasDeJogoSection />)
  expect(await screen.findByText('Não foi possível carregar.')).toBeOnTheScreen()
  await press('button', 'Tentar de novo')
  expect(screen.getByText('As contas de jogo estão desligadas no momento.')).toBeOnTheScreen()
})
