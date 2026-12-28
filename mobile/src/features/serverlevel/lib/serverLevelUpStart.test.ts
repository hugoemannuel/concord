import { AppState } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { REPLAY_COOLDOWN_MS } from '../../levels/lib/replayLevelUp'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { celebratedLevelPref } from '../store/celebratedLevelPref'
import { useServerLevelStore } from '../store/serverLevelStore'
import { useServerLevelUpStore } from '../store/serverLevelUpStore'
import { isViewingServer, offerServerLevelUp, playServerLevelOf, replayServerLevelUp, watchServerLevelUps } from './serverLevelUpStart'

jest.mock('expo-secure-store')
jest.mock('../api/serverLevel', () => ({ fetchServerLevel: () => new Promise(() => {}) }))

let onAppChange: () => void = () => undefined
const appState = (state: string): void => {
  AppState.currentState = state as typeof AppState.currentState
  onAppChange()
}
const openServer = (serverId: string | null): void => useSelectedServerStore.setState({ serverId })
const progress = (server_id: string, level: number): void => useServerLevelStore.getState().apply({ server_id, level, xp: 0, xp_into_level: 0, xp_for_next: 100 })
const shown = (): { level: number; previous: number } | null => {
  const now = useServerLevelUpStore.getState().current
  return now && { level: now.level, previous: now.previous }
}

let stop: () => void = () => undefined
beforeEach(() => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    onAppChange = listener as () => void
    return { remove: jest.fn() } as never
  })
  AppState.currentState = 'active'
  useAuthStore.setState({ user: { id: 'eu' } as never })
  for (const id of ['s1', 's2']) celebratedLevelPref.set('eu', id, 0)
  openServer(null)
  useServerLevelStore.getState().reset()
  useServerLevelUpStore.getState().close()
})
afterEach(() => stop())

describe('quem vê a subida de nível do servidor', () => {
  it('quem está no servidor vê na hora; o mesmo nível não toca outra vez', () => {
    openServer('s1')
    expect(isViewingServer('s1')).toBe(true)
    expect(offerServerLevelUp('s1', 5, 4)).toBe(true)
    expect(shown()).toEqual({ level: 5, previous: 4 })
    useServerLevelUpStore.getState().close()
    expect(offerServerLevelUp('s1', 5, 4)).toBe(false)
    expect(shown()).toBeNull()
  })

  it('quem estava em outro servidor vê uma vez, ao abrir o servidor', () => {
    stop = watchServerLevelUps()
    openServer('s2')
    expect(offerServerLevelUp('s1', 5, 4)).toBe(false)
    openServer('s1')
    expect(shown()).toBeNull()
    progress('s1', 5)
    expect(shown()).toEqual({ level: 5, previous: 4 })
    useServerLevelUpStore.getState().close()
    openServer('s2')
    openServer('s1')
    expect(shown()).toBeNull()
  })

  it('na primeira visita só marca o nível atual; depois a subida ao vivo toca', () => {
    stop = watchServerLevelUps()
    progress('s1', 12)
    openServer('s1')
    expect(shown()).toBeNull()
    // O update chega antes do up e não pode "gastar" a animação.
    progress('s1', 13)
    expect(offerServerLevelUp('s1', 13, 12)).toBe(true)
    expect(shown()).toEqual({ level: 13, previous: 12 })
  })

  it('com o app em segundo plano, espera a pessoa voltar', () => {
    stop = watchServerLevelUps()
    progress('s1', 3)
    openServer('s1')
    appState('background')
    progress('s1', 4)
    expect(offerServerLevelUp('s1', 4, 3)).toBe(false)
    expect(shown()).toBeNull()
    appState('active')
    expect(shown()).toEqual({ level: 4, previous: 3 })
  })

  it('sem conta aberta não toca nem guarda', () => {
    useAuthStore.setState({ user: null })
    openServer('s1')
    expect(offerServerLevelUp('s1', 5, 4)).toBe(false)
  })
})

describe('rever a animação pelo selo', () => {
  let now = 1_800_000_000_000
  beforeEach(() => {
    now += 10 * REPLAY_COOLDOWN_MS
  })

  it('toca o nível atual mesmo já visto, sem gastar a próxima subida, com intervalo mínimo entre toques', () => {
    openServer('s1')
    progress('s1', 7)
    expect(replayServerLevelUp('s1', now)).toBe(true)
    expect(shown()).toEqual({ level: 7, previous: 6 })
    expect(replayServerLevelUp('s1', now + REPLAY_COOLDOWN_MS - 1)).toBe(false)
    expect(offerServerLevelUp('s1', 8, 7)).toBe(true)
  })

  it('sem o nível carregado não toca; no nível 1 a contagem não desce do 1', () => {
    expect(replayServerLevelUp('s1', now)).toBe(false)
    progress('s1', 1)
    replayServerLevelUp('s1', now)
    expect(shown()).toEqual({ level: 1, previous: 1 })
  })

  it('pelo rank: um servidor em que você não está, com o nome e o ícone dele', () => {
    expect(playServerLevelOf({ serverId: 'fora', level: 10, name: 'BH RX', iconUrl: 'a.gif' }, now)).toBe(true)
    expect(useServerLevelUpStore.getState().current).toMatchObject({ serverId: 'fora', name: 'BH RX', iconUrl: 'a.gif', previous: 9 })
  })
})
