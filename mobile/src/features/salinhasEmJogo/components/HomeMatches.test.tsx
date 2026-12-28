import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { claimSeat } from '../api/salinhas'
import { seat, vagas } from '../lib/fixtures.test-utils'
import { useSalinhasStore } from '../store/salinhasStore'
import { HomeMatches } from './HomeMatches'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), router: { push: jest.fn() } }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../call/lib/callRuntime', () => ({ callController: {} }))
jest.mock('../api/salinhas', () => ({ listMatches: jest.fn().mockResolvedValue([]), getMatch: jest.fn(), claimSeat: jest.fn() }))

const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString()
const minha = vagas({ id: 'a', game: 'Valorant', starts_at: soon })
const aberta = vagas({ id: 'b', game: 'CS2', starts_at: soon, created_by: 'zeca', seats: [seat('a', 0, 'zeca'), seat('a', 1)] })

const seed = (vagasList: ReturnType<typeof vagas>[]) => useSalinhasStore.setState({ lists: { vagas: vagasList, duelo: [], mine: [] }, byId: {}, missing: {} })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'ana' } as never })
  useServersStore.setState({ servers: [{ id: 'cla', name: 'Clã', owner_id: 'x' }] })
})

it('sem partida, não ocupa a tela inicial', async () => {
  seed([])
  const { toJSON } = await render(<HomeMatches />)
  expect(toJSON()).toBeNull()
})

it('as minhas abrem os times; as abertas têm o botão de entrar; tocar abre a partida', async () => {
  ;(claimSeat as jest.Mock).mockResolvedValue(aberta)
  seed([minha, aberta])
  await render(<HomeMatches />)
  expect(screen.getByText('Suas partidas')).toBeOnTheScreen()
  expect(screen.getByText('Precisando de gente agora')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('link', { name: 'Abrir a partida de CS2' }))
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/salinhas/[id]', params: { id: 'b' } })
  await fireEvent.press(screen.getByRole('button', { name: 'Ver os times' }))
  expect(screen.getByText('Times da partida')).toBeOnTheScreen()
})

it('entrar no time pela tela inicial pega a vaga', async () => {
  ;(claimSeat as jest.Mock).mockResolvedValue(aberta)
  seed([aberta])
  await render(<HomeMatches />)
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Pegar a vaga' })))
  expect(claimSeat).toHaveBeenCalledWith('b', undefined)
})
