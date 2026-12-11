import { fetchActivities } from '../api/activities'
import { useActivityStore } from './activityStore'

jest.mock('../api/activities', () => ({ fetchActivities: jest.fn() }))

const game = { name: 'Valorant', kind: 'game', started_at: 5 }

beforeEach(() => useActivityStore.setState({ byUser: {} }))

describe('activityStore', () => {
  it('carga inicial: jogo e música; quem não veio perde a atividade', async () => {
    useActivityStore.setState({ byUser: { b: { game: { name: 'X', started_at: 1 } } } })
    jest.mocked(fetchActivities).mockResolvedValue({ a: { ...game, listening: { app: 'Spotify', title: 'Som', started_at: 2 } } })
    await useActivityStore.getState().load(['a', 'b'])
    expect(useActivityStore.getState().byUser).toEqual({ a: { game: { name: 'Valorant', started_at: 5 }, listening: { app: 'Spotify', title: 'Som', started_at: 2 } } })
  })

  it('presence:activity troca o jogo; sem o campo listening a música fica', () => {
    useActivityStore.setState({ byUser: { a: { listening: { app: 'S', title: 'T', started_at: 1 } } } })
    const { applyWsEvent } = useActivityStore.getState()
    applyWsEvent({ type: 'presence:activity', payload: { user_id: 'a', activity: game } })
    expect(useActivityStore.getState().byUser.a).toEqual({ game: { name: 'Valorant', started_at: 5 }, listening: { app: 'S', title: 'T', started_at: 1 } })
    applyWsEvent({ type: 'presence:activity', payload: { user_id: 'a', activity: null, listening: null } })
    expect(useActivityStore.getState().byUser.a).toBeUndefined()
    applyWsEvent({ type: 'outro', payload: {} })
  })
})
