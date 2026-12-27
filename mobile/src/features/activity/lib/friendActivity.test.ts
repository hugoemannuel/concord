import { activityCardText, activityElapsed, activeFriends, sanitizeGame, sanitizeListening } from './friendActivity'

describe('friendActivity', () => {
  it('jogo e app desktop: só aceita o formato do servidor', () => {
    expect(sanitizeGame({ name: ' Valorant ', kind: 'game', started_at: 10 })).toEqual({ name: 'Valorant', started_at: 10 })
    expect(sanitizeGame({ name: ' Visual Studio Code ', kind: 'app', started_at: 10 })).toEqual({ name: 'Visual Studio Code', kind: 'app', started_at: 10 })
    expect(sanitizeGame({ name: '', kind: 'game', started_at: 10 })).toBeNull()
    expect(sanitizeGame({ name: 'X', kind: 'music', started_at: 10 })).toBeNull()
    expect(sanitizeGame(null)).toBeNull()
  })

  it('música: app e título obrigatórios', () => {
    expect(sanitizeListening({ app: 'Spotify', title: 'Música', artist: 'Banda', started_at: 1 })).toEqual({ app: 'Spotify', title: 'Música', artist: 'Banda', started_at: 1 })
    expect(sanitizeListening({ app: 'Spotify', title: '', started_at: 1 })).toBeNull()
  })

  it('há quanto tempo', () => {
    const now = 10 * 3_600_000
    expect(activityElapsed(now - 30_000, now)).toBe('agora')
    expect(activityElapsed(now - 5 * 60_000, now)).toBe('há 5 min')
    expect(activityElapsed(now - 2 * 3_600_000, now)).toBe('há 2 h')
    expect(activityElapsed(now - 30 * 3_600_000, now)).toBe('há 1 d')
  })

  it('jogando primeiro (o mais recente antes), depois ouvindo; quem joga não repete', () => {
    const friends = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const byUser = {
      a: { game: { name: 'X', started_at: 1 }, listening: { app: 'S', title: 'T', started_at: 1 } },
      b: { game: { name: 'Y', started_at: 5 } },
      c: { listening: { app: 'S', title: 'U', started_at: 1 } }
    }
    expect(activeFriends(friends, byUser).map((r) => `${r.friend.id}:${r.kind}`)).toEqual(['b:game', 'a:game', 'c:listening'])
  })
})

describe('o que a pessoa escolheu esconder', () => {
  it('jogo sem o tempo e música em modo discreto passam pela validação', () => {
    expect(sanitizeGame({ kind: 'game', name: 'VALORANT', started_at: 1, hide_time: true })).toEqual({ name: 'VALORANT', started_at: 1, hide_time: true })
    expect(sanitizeListening({ app: 'Spotify', details_hidden: true, started_at: 1 })).toEqual({ app: 'Spotify', title: '', details_hidden: true, started_at: 1 })
  })

  it('o cartão não mostra o tempo nem a faixa escondidos', () => {
    const friend = { id: 'a' }
    expect(activityCardText({ friend, kind: 'game', game: { name: 'VALORANT', started_at: 0, hide_time: true } }, 60 * 60_000)).toEqual({
      title: 'VALORANT',
      detail: 'Jogando',
      spoken: 'jogando VALORANT'
    })
    expect(activityCardText({ friend, kind: 'listening', listening: { app: 'Spotify', title: '', details_hidden: true, started_at: 0 } }, 0)).toEqual({
      title: 'Ouvindo Spotify',
      detail: 'Spotify',
      spoken: 'ouvindo Spotify'
    })
    expect(activityCardText({ friend, kind: 'game', game: { name: 'VALORANT', started_at: 0 } }, 5 * 60_000).detail).toBe('há 5 min')
    expect(activityCardText({ friend, kind: 'game', game: { name: 'Visual Studio Code', kind: 'app', started_at: 0, hide_time: true } }, 60_000)).toEqual({
      title: 'Visual Studio Code',
      detail: 'Usando',
      spoken: 'usando Visual Studio Code'
    })
    expect(activityCardText({ friend, kind: 'game', game: { name: 'Claude', kind: 'app', started_at: 0 } }, 5 * 60_000)).toEqual({
      title: 'Claude',
      detail: 'há 5 min',
      spoken: 'usando Claude, há 5 min'
    })
  })
})

describe('friendActivity: o que o cartão de perfil usa', () => {
  it('música guarda álbum, duração e a escolha de esconder o tempo', () => {
    expect(sanitizeListening({ app: 'Spotify', title: 'Música', artist: 'Banda', album: 'Disco', duration_ms: 200_000, hide_time: true, started_at: 1 })).toEqual({
      app: 'Spotify',
      title: 'Música',
      artist: 'Banda',
      album: 'Disco',
      duration_ms: 200_000,
      hide_time: true,
      started_at: 1
    })
    expect(sanitizeListening({ app: 'Spotify', title: 'Música', duration_ms: -5, album: '  ', started_at: 1 })).toEqual({ app: 'Spotify', title: 'Música', started_at: 1 })
    expect(sanitizeListening({ app: 'Spotify', details_hidden: true, hide_time: true, started_at: 1 })).toEqual({ app: 'Spotify', title: '', details_hidden: true, hide_time: true, started_at: 1 })
  })
})
