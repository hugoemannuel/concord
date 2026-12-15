import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  getAppSounds: vi.fn(),
  saveAppSounds: vi.fn(),
  uploadAppSound: vi.fn(),
  deleteAppSound: vi.fn()
}))
vi.mock('../api/appSounds', () => api)
vi.mock('../../../shared/lib/config', () => ({ API_BASE_URL: '/api' }))
const clips = vi.hoisted(() => ({ playClip: vi.fn(() => Promise.resolve(true)), stopClip: vi.fn() }))
vi.mock('./clipPlayer', () => clips)

import { useAuthStore, type User } from '../../auth/store/authStore'
import * as sounds from '../../call/lib/sounds'
import { setSeasonClock } from '../../seasonal/lib/natalSeason'
import { useNatalPrefsStore } from '../../seasonal/store/natalPrefsStore'
import { useThemeStore } from '../../settings/store/themeStore'
import { useAppSoundsStore } from '../store/appSoundsStore'
import { startAppSounds } from './appSoundsStart'

const me = { id: 'eu', username: 'eu' } as User

beforeEach(() => {
  vi.clearAllMocks()
  api.getAppSounds.mockResolvedValue({ pack: 'bolhas', volume: 100, events: {}, custom: {} })
  useAuthStore.setState({ user: null })
  useAppSoundsStore.getState().reset()
})

describe('startAppSounds', () => {
  it('liga o handler no playSound e desliga no fim', () => {
    const spy = vi.spyOn(sounds, 'setSoundHandler')
    const stop = startAppSounds()
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ play: expect.any(Function) }))
    stop()
    expect(spy).toHaveBeenLastCalledWith(null)
  })

  it('carrega ao entrar e limpa ao sair da conta', async () => {
    const stop = startAppSounds()
    useAuthStore.setState({ user: me })
    await vi.waitFor(() => expect(useAppSoundsStore.getState().settings.pack).toBe('bolhas'))
    useAuthStore.setState({ user: { ...me } })
    expect(api.getAppSounds).toHaveBeenCalledTimes(1)
    useAuthStore.setState({ user: null })
    expect(useAppSoundsStore.getState().settings.pack).toBe('salinha')
    stop()
  })
})

// Tema de Natal (features/seasonal): quem está no pacote padrão ouve os sons
// natalinos enquanto o tema vale e "Sons de Natal" está ligado.
describe('startAppSounds com o tema de Natal', () => {
  beforeAll(() => setSeasonClock(() => new Date(2026, 11, 20)))
  afterAll(() => setSeasonClock(null))

  /** Liga os sons e devolve o handler que o playSound usa. */
  function start(): { play: (name: sounds.SoundName) => boolean; stop: () => void } {
    const spy = vi.spyOn(sounds, 'setSoundHandler')
    const stop = startAppSounds()
    const handler = spy.mock.calls.at(-1)![0]!
    return { play: handler.play, stop }
  }
  const notes = (): ReturnType<typeof vi.spyOn> => vi.spyOn(sounds, 'playNotes').mockImplementation(() => {})

  beforeEach(() => {
    useThemeStore.setState({ theme: 'natal', preference: 'natal', seasonal: true, natalAvailable: true })
    useNatalPrefsStore.setState({ snow: true, sounds: true })
  })

  it('no pacote padrão toca o clipe de Natal', () => {
    const playNotes = notes()
    const { play, stop } = start()
    expect(play('mention')).toBe(true)
    expect(clips.playClip).toHaveBeenCalledWith('mention', 'pack:natal:mention', 1, expect.any(Function))
    expect(playNotes).not.toHaveBeenCalled()
    expect(useAppSoundsStore.getState().settings.pack).toBe('salinha')
    stop()
  })

  it('com "Sons de Natal" desligado, ou fora do tema, toca o som padrão', () => {
    const playNotes = notes()
    const { play, stop } = start()
    useNatalPrefsStore.setState({ sounds: false })
    play('mention')
    useNatalPrefsStore.setState({ sounds: true })
    useThemeStore.setState({ theme: 'midnight', preference: 'midnight', seasonal: false })
    play('mention')
    expect(playNotes).toHaveBeenCalledTimes(2)
    expect(playNotes).toHaveBeenLastCalledWith(sounds.SOUNDS.mention, { gain: 1 })
    expect(clips.playClip).not.toHaveBeenCalled()
    stop()
  })

  it('quem escolheu outro pacote não ouve o Natal', () => {
    const playNotes = notes()
    const { play, stop } = start()
    useAppSoundsStore.setState({ settings: { pack: 'bolhas', volume: 100, events: {} } })
    play('mention')
    expect(clips.playClip).not.toHaveBeenCalled()
    expect(playNotes).toHaveBeenCalledTimes(1)
    stop()
  })
})
