import { activityLine, listeningSummary, trackProgress } from './listeningProgress'

describe('trackProgress', () => {
  it('com duração: tempo tocado, total e a fração, sem passar do fim', () => {
    expect(trackProgress(0, 225_000, 83_000)).toEqual({ elapsed: '1:23', total: '3:45', ratio: 83_000 / 225_000 })
    expect(trackProgress(0, 60_000, 90_000)).toEqual({ elapsed: '1:00', total: '1:00', ratio: 1 })
  })

  it('sem duração: só o tempo tocado; hora cheia mostra as horas', () => {
    expect(trackProgress(0, undefined, 5_000)).toEqual({ elapsed: '0:05', total: null, ratio: null })
    expect(trackProgress(0, undefined, 3_725_000)).toEqual({ elapsed: '1:02:05', total: null, ratio: null })
    expect(trackProgress(10_000, undefined, 0).elapsed).toBe('0:00')
  })
})

describe('activityLine', () => {
  it('o jogo vem antes da música; sem nenhum dos dois, nada', () => {
    const game = { name: 'Valorant', started_at: 1 }
    const listening = { app: 'Spotify', title: 'Música boa', artist: 'Banda', started_at: 1 }
    expect(activityLine({ game, listening })).toEqual({ kind: 'game', text: 'Valorant', spoken: 'Jogando Valorant' })
    expect(activityLine({ listening })).toEqual({ kind: 'listening', text: 'Ouvindo Música boa', spoken: 'Ouvindo Música boa, de Banda (Spotify)' })
    expect(activityLine({})).toBeNull()
    expect(activityLine(undefined)).toBeNull()
  })

  it('modo discreto: só o app', () => {
    const listening = { app: 'Spotify', title: '', details_hidden: true as const, started_at: 1 }
    expect(activityLine({ listening })).toEqual({ kind: 'listening', text: 'Ouvindo Spotify', spoken: 'Ouvindo Spotify' })
    expect(listeningSummary(listening)).toBe('Ouvindo Spotify')
  })

  it('app desktop usa kind app e leitura "Usando <app>"', () => {
    expect(activityLine({ game: { name: 'Antigravity', kind: 'app', started_at: 1 } })).toEqual({
      kind: 'app',
      text: 'Antigravity',
      spoken: 'Usando Antigravity'
    })
  })
})
