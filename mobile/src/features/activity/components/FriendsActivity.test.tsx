import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useActivityStore } from '../store/activityStore'
import { fetchActivities } from '../api/activities'
import { FriendsActivity } from './FriendsActivity'

jest.mock('../api/activities', () => ({ fetchActivities: jest.fn() }))
let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))

const friend = (id: string, name: string) => ({ id, username: name.toLowerCase(), display_name: name })

beforeEach(() => useActivityStore.setState({ byUser: {} }))

describe('FriendsActivity', () => {
  it('mostra quem joga e quem ouve; tocar abre a conversa', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({
      a: { name: 'Valorant', kind: 'game', started_at: Date.now() - 5 * 60_000 },
      b: { listening: { app: 'Spotify', title: 'Música boa', artist: 'Banda', started_at: 1 } }
    })
    const onOpen = jest.fn()
    await render(<FriendsActivity friends={[friend('a', 'Ana'), friend('b', 'Bia'), friend('c', 'Caio')]} onOpenFriend={onOpen} />)
    expect(await screen.findByText('Atividade — 2')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ana, jogando Valorant, há 5 min' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Bia, ouvindo Música boa — Banda no Spotify' }))
    expect(onOpen).toHaveBeenCalledWith(friend('b', 'Bia'))
  })

  it('ninguém em atividade: nada aparece; aviso ao vivo faz aparecer', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({})
    await render(<FriendsActivity friends={[friend('a', 'Ana')]} onOpenFriend={jest.fn()} />)
    expect(screen.queryByText(/Atividade/)).toBeNull()
    await act(async () => mockWs?.({ type: 'presence:activity', payload: { user_id: 'a', activity: { name: 'Minecraft', kind: 'game', started_at: Date.now() } } }))
    expect(screen.getByText('Atividade — 1')).toBeOnTheScreen()
  })
})
