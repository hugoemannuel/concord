import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fetchActivities } from '../api/activities'
import { useActivityStore } from '../store/activityStore'
import { ProfileActivities } from './ProfileActivities'

jest.mock('../api/activities', () => ({ fetchActivities: jest.fn() }))
let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: () => () => {} }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))

beforeEach(() => {
  jest.clearAllMocks()
  useActivityStore.setState({ byUser: {} })
})

describe('ProfileActivities', () => {
  it('lê a atividade da pessoa e mostra "Jogando agora" com o tempo', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { name: 'Valorant', kind: 'game', started_at: Date.now() - 5 * 60_000 } })
    await render(<ProfileActivities userId="u1" />)
    expect(fetchActivities).toHaveBeenCalledWith(['u1'])
    expect(await screen.findByText('Jogando agora')).toBeOnTheScreen()
    expect(screen.getByText('Valorant')).toBeOnTheScreen()
    expect(screen.getByText('há 5 min')).toBeOnTheScreen()
  })

  it('jogo com o tempo escondido: sem o "há quanto tempo"', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { name: 'Valorant', kind: 'game', started_at: Date.now() - 5 * 60_000, hide_time: true } })
    await render(<ProfileActivities userId="u1" />)
    expect(await screen.findByText('Valorant')).toBeOnTheScreen()
    expect(screen.queryByText('há 5 min')).toBeNull()
  })

  it('ouvindo: música, artista, álbum e a barra de tempo', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { listening: { app: 'Spotify', title: 'Música boa', artist: 'Banda', album: 'Disco', started_at: Date.now(), duration_ms: 200_000 } } })
    await render(<ProfileActivities userId="u1" />)
    expect(await screen.findByText('Ouvindo Spotify')).toBeOnTheScreen()
    expect(screen.getByText('Música boa')).toBeOnTheScreen()
    expect(screen.getByText('Banda')).toBeOnTheScreen()
    expect(screen.getByText('Disco')).toBeOnTheScreen()
    expect(screen.getByRole('progressbar', { name: 'Progresso da música' })).toBeOnTheScreen()
  })

  it('modo discreto: só "Ouvindo Spotify", sem a música', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { listening: { app: 'Spotify', details_hidden: true, hide_time: true, started_at: Date.now() } } })
    await render(<ProfileActivities userId="u1" />)
    expect(await screen.findByText('Ouvindo Spotify')).toBeOnTheScreen()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('sem atividade nada aparece; o aviso ao vivo faz aparecer', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({})
    await render(<ProfileActivities userId="u1" />)
    expect(screen.queryByText('Jogando agora')).toBeNull()
    await act(async () => mockWs?.({ type: 'presence:activity', payload: { user_id: 'u1', activity: { name: 'Minecraft', kind: 'game', started_at: Date.now() } } }))
    expect(screen.getByText('Minecraft')).toBeOnTheScreen()
  })

  it('app desktop mostra "Usando agora" com o tempo', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { name: 'Visual Studio Code', kind: 'app', started_at: Date.now() - 5 * 60_000 } })
    await render(<ProfileActivities userId="u1" />)
    expect(await screen.findByText('Usando agora')).toBeOnTheScreen()
    expect(screen.getByText('Visual Studio Code')).toBeOnTheScreen()
    expect(screen.getByText('há 5 min')).toBeOnTheScreen()
  })

  it('sem id (prévia do perfil): não busca nada', async () => {
    await render(<ProfileActivities userId={undefined} />)
    expect(fetchActivities).not.toHaveBeenCalled()
    void fireEvent
  })
})
