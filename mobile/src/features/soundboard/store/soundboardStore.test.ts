import * as SecureStore from 'expo-secure-store'
import { listFavoriteSounds, listMySounds, setFavoriteSound } from '../api/soundboard'
import { useSoundboardStore } from './soundboardStore'

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(() => Promise.resolve(null)), setItemAsync: jest.fn(() => Promise.resolve()) }))
jest.mock('../api/soundboard', () => ({
  listMySounds: jest.fn(),
  listFavoriteSounds: jest.fn(),
  setFavoriteSound: jest.fn()
}))

const snd = (id: string, server_id = 's1') => ({ id, server_id, name: id, emoji: null, duration_ms: 1000 })

beforeEach(() => {
  jest.clearAllMocks()
  useSoundboardStore.setState(useSoundboardStore.getInitialState())
})

describe('soundboardStore', () => {
  it('carrega os sons e os favoritos', async () => {
    jest.mocked(listMySounds).mockResolvedValue([{ server_id: 's1', server_name: 'Um', sounds: [snd('a')] }])
    jest.mocked(listFavoriteSounds).mockResolvedValue([snd('a')])
    await useSoundboardStore.getState().load()
    const s = useSoundboardStore.getState()
    expect(s.groups[0].sounds[0].id).toBe('a')
    expect(s.favorites.map((f) => f.id)).toEqual(['a'])
    expect(s.loaded).toBe(true)
  })

  it('falha ao carregar não apaga o que já tinha', async () => {
    useSoundboardStore.setState({ groups: [{ server_id: 's1', server_name: 'Um', sounds: [snd('a')] }], loaded: true })
    jest.mocked(listMySounds).mockRejectedValue(new Error('rede'))
    jest.mocked(listFavoriteSounds).mockRejectedValue(new Error('rede'))
    await useSoundboardStore.getState().load()
    expect(useSoundboardStore.getState().groups).toHaveLength(1)
  })

  it('favoritar troca a lista pela que o servidor devolve', async () => {
    jest.mocked(setFavoriteSound).mockResolvedValue([snd('b')])
    await useSoundboardStore.getState().toggleFavorite('b')
    expect(setFavoriteSound).toHaveBeenCalledWith('b', true)
    expect(useSoundboardStore.getState().favorites.map((f) => f.id)).toEqual(['b'])
    jest.mocked(setFavoriteSound).mockResolvedValue([])
    await useSoundboardStore.getState().toggleFavorite('b')
    expect(setFavoriteSound).toHaveBeenLastCalledWith('b', false)
  })

  it('volume fica entre 0 e 1 e é salvo no aparelho', async () => {
    useSoundboardStore.getState().setVolume(1.4)
    expect(useSoundboardStore.getState().volume).toBe(1)
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('salinha-soundboard', JSON.stringify({ volume: 1 }))
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(JSON.stringify({ volume: 0.3 }))
    await useSoundboardStore.getState().hydrate()
    expect(useSoundboardStore.getState().volume).toBe(0.3)
  })

  it('selo: marca quem tocou e só o mesmo toque tira', () => {
    const { startPlay, endPlay } = useSoundboardStore.getState()
    const first = startPlay('u1', { id: 'a', name: 'Aplausos', emoji: '👏' })
    const second = startPlay('u1', { id: 'b', name: 'Buzina', emoji: null })
    endPlay('u1', first)
    expect(useSoundboardStore.getState().plays.u1?.soundId).toBe('b')
    endPlay('u1', second)
    expect(useSoundboardStore.getState().plays.u1).toBeUndefined()
  })

  it('som apagado sai da lista e dos favoritos; editado é trocado', () => {
    useSoundboardStore.setState({ groups: [{ server_id: 's1', server_name: 'Um', sounds: [snd('a'), snd('b')] }], favorites: [snd('a')] })
    const { applySoundEvent } = useSoundboardStore.getState()
    applySoundEvent({ type: 'soundboard:updated', payload: { server_id: 's1', sound: { ...snd('b'), name: 'Nova' } } })
    applySoundEvent({ type: 'soundboard:deleted', payload: { server_id: 's1', sound_id: 'a' } })
    const s = useSoundboardStore.getState()
    expect(s.groups[0].sounds.map((x) => x.name)).toEqual(['Nova'])
    expect(s.favorites).toEqual([])
  })
})
