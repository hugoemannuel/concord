import { useAuthStore } from '../../auth/store/authStore'
import { useLevelStore } from '../store/levelStore'
import { useLevelBannerStore } from '../store/levelBannerStore'
import { useLevelSceneStore } from '../store/levelSceneStore'
import { replayLevelUp, resetReplay } from './replayLevelUp'

jest.mock('expo-secure-store')

beforeEach(() => {
  resetReplay()
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useLevelStore.setState({ levels: { eu: 40, ana: 23 }, me: null })
  useLevelBannerStore.setState({ banner: null })
  useLevelSceneStore.setState({ scene: null })
})

describe('replayLevelUp', () => {
  it('o meu selo toca a minha subida: faixa e cena (o 40 é marco)', () => {
    replayLevelUp('eu', 'Mugis', 1000)
    expect(useLevelBannerStore.getState().banner).toMatchObject({ level: 40, previous: 39, name: undefined })
    expect(useLevelSceneStore.getState().scene).toMatchObject({ level: 40, previous: 39 })
  })

  it('o selo de outra pessoa toca a dela, com o nome', () => {
    replayLevelUp('ana', 'Ana', 1000)
    expect(useLevelBannerStore.getState().banner).toMatchObject({ level: 23, previous: 22, name: 'Ana' })
  })

  it('3 s entre um toque e outro; sem nível conhecido, nada', () => {
    replayLevelUp('eu', 'Mugis', 1000)
    useLevelBannerStore.setState({ banner: null })
    replayLevelUp('eu', 'Mugis', 2000)
    expect(useLevelBannerStore.getState().banner).toBeNull()
    replayLevelUp('eu', 'Mugis', 4000)
    expect(useLevelBannerStore.getState().banner).not.toBeNull()
    useLevelBannerStore.setState({ banner: null })
    replayLevelUp('ninguem', 'X', 9000)
    expect(useLevelBannerStore.getState().banner).toBeNull()
  })
})
