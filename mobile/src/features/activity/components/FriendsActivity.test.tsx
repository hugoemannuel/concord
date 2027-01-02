import { StyleSheet } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useActivityStore } from '../store/activityStore'
import { fetchActivities } from '../api/activities'
import { useActivities } from '../hooks/useActivities'
import { FriendsActivity } from './FriendsActivity'

jest.mock('../api/activities', () => ({ fetchActivities: jest.fn() }))
let mockWs: ((e: { type: string; payload: unknown }) => void) | null = null
let mockReconnect: (() => void) | null = null
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: (l: () => void) => ((mockReconnect = l), () => {}) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: typeof mockWs) => ((mockWs = l), () => {}) }))

const friend = (id: string, name: string) => ({ id, username: name.toLowerCase(), display_name: name })

// Na tela, quem lê a atividade é o FriendsScreen; aqui o hook faz esse papel.
function Subject(props: React.ComponentProps<typeof FriendsActivity>) {
  useActivities(props.friends.map((f) => f.id))
  return <FriendsActivity {...props} />
}

beforeEach(() => useActivityStore.setState({ byUser: {} }))

describe('FriendsActivity', () => {
  it('mostra quem joga e quem ouve; tocar abre a conversa', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({
      a: { name: 'Valorant', kind: 'game', started_at: Date.now() - 5 * 60_000 },
      b: { listening: { app: 'Spotify', title: 'Música boa', artist: 'Banda', started_at: 1 } }
    })
    const onOpen = jest.fn()
    await render(<Subject friends={[friend('a', 'Ana'), friend('b', 'Bia'), friend('c', 'Caio')]} onOpenFriend={onOpen} />)
    expect(await screen.findByText('Atividade — 2')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ana, jogando Valorant, há 5 min' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Bia, ouvindo Música boa — Banda no Spotify' }))
    expect(onOpen).toHaveBeenCalledWith(friend('b', 'Bia'))
  })

  it('mostra quem está usando aplicativo desktop', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({
      a: { name: 'Antigravity', kind: 'app', started_at: Date.now() - 5 * 60_000 }
    })
    await render(<Subject friends={[friend('a', 'Ana')]} onOpenFriend={jest.fn()} />)
    expect(await screen.findByText('Atividade — 1')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ana, usando Antigravity, há 5 min' })).toBeOnTheScreen()
  })

  it('ninguém em atividade: nada aparece; aviso ao vivo faz aparecer', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({})
    await render(<Subject friends={[friend('a', 'Ana')]} onOpenFriend={jest.fn()} />)
    expect(screen.queryByText(/Atividade/)).toBeNull()
    await act(async () => mockWs?.({ type: 'presence:activity', payload: { user_id: 'a', activity: { name: 'Minecraft', kind: 'game', started_at: Date.now() } } }))
    expect(screen.getByText('Atividade — 1')).toBeOnTheScreen()
  })

  it('a conexão voltou: relê a atividade (o que mudou com ela caída)', async () => {
    jest.mocked(fetchActivities).mockResolvedValueOnce({ a: { name: 'Valorant', kind: 'game', started_at: Date.now() } }).mockResolvedValueOnce({})
    await render(<Subject friends={[friend('a', 'Ana')]} onOpenFriend={jest.fn()} />)
    expect(await screen.findByText('Atividade — 1')).toBeOnTheScreen()
    await act(async () => mockReconnect?.())
    expect(screen.queryByText(/Atividade/)).toBeNull()
  })
})

describe('FriendsActivity: moldura (#482)', () => {
  it('o card da atividade mostra a moldura do amigo', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ a: { name: 'Valorant', kind: 'game', started_at: Date.now() } })
    await render(<Subject friends={[{ ...friend('a', 'Ana'), avatar_decoration_url: '/api/profile-media/d' }]} onOpenFriend={jest.fn()} />)
    expect(await screen.findByText('Atividade — 1')).toBeOnTheScreen()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
  })
})

describe('FriendsActivity: estilo do nome (#1040)', () => {
  it('o card da atividade mostra o nome com o estilo do amigo', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ a: { name: 'Valorant', kind: 'game', started_at: Date.now() } })
    await render(<Subject friends={[{ ...friend('a', 'Ana'), name_style: { effect: 'solid', colors: ['#00ff00'] } }]} onOpenFriend={jest.fn()} />)
    expect(StyleSheet.flatten((await screen.findByText('Ana')).props.style).color).toBe('#00ff00')
  })
})
