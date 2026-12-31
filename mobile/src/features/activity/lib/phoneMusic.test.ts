import { playingTrack, trackChanged, type PlayerState } from './phoneMusic'

const song = (over: Partial<PlayerState> = {}): PlayerState => ({ app: 'com.spotify.music', title: 'Águas de Março', artist: 'Elis Regina', album: 'Elis & Tom', playing: true, positionMs: 83_000, durationMs: 225_000, ...over })
const NOW = 10_000_000

describe('música tocando no celular', () => {
  it('leva o nome do player e o começo da faixa', () => {
    expect(playingTrack([song()], NOW)).toEqual({ app: 'Spotify', title: 'Águas de Março', artist: 'Elis Regina', album: 'Elis & Tom', durationMs: 225_000, startedAt: NOW - 83_000 })
  })

  it('pausada, sem título ou de app que não é player: nada', () => {
    expect(playingTrack([song({ playing: false })], NOW)).toBeNull()
    expect(playingTrack([song({ title: ' \n' })], NOW)).toBeNull()
    expect(playingTrack([song({ app: 'com.google.android.youtube' }), song({ app: 'com.whatsapp' })], NOW)).toBeNull()
  })

  it('com dois players, vale o que está tocando', () => {
    expect(playingTrack([song({ playing: false }), song({ app: 'deezer.android.app' })], NOW)?.app).toBe('Deezer')
  })

  it('duração e posição desconhecidas viram zero; texto longo é cortado', () => {
    const track = playingTrack([song({ durationMs: -1, positionMs: -1, title: 'x'.repeat(200) })], NOW)
    expect(track).toMatchObject({ durationMs: 0, startedAt: NOW })
    expect(track?.title).toHaveLength(128)
  })

  it('player que não informa a posição não recomeça a faixa a cada leitura', () => {
    const unknown = song({ positionMs: -1 })
    expect(trackChanged(playingTrack([unknown], NOW), playingTrack([unknown], NOW + 60_000)!)).toBe(false)
  })

  it('só avisa de novo com outra faixa ou outro ponto da mesma', () => {
    const track = playingTrack([song()], NOW)!
    expect(trackChanged(null, track)).toBe(true)
    expect(trackChanged(track, playingTrack([song({ positionMs: 93_500 })], NOW + 10_000)!)).toBe(false)
    expect(trackChanged(track, playingTrack([song({ positionMs: 200_000 })], NOW)!)).toBe(true)
    expect(trackChanged(track, playingTrack([song({ title: 'Corcovado' })], NOW)!)).toBe(true)
  })
})
