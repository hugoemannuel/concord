import { gamePayload, MAX_ITEMS, musicPayload, noteItem, PHONE_ACTIVITY_OFF, savedPhonePrefs, switchItem, type PhoneActivityPrefs } from './phoneActivityPrefs'

const ON: PhoneActivityPrefs = { ...PHONE_ACTIVITY_OFF, games: true, music: true }
const game = { name: 'Free Fire', startedAt: 500 }
const track = { app: 'Spotify', title: 'Corcovado', artist: 'Tom Jobim', album: 'Wave', durationMs: 200_000, startedAt: 1_000 }

describe('o que sai do celular', () => {
  it('desligado de fábrica: nada', () => {
    expect(gamePayload(game, PHONE_ACTIVITY_OFF)).toBeNull()
    expect(musicPayload(track, PHONE_ACTIVITY_OFF, 5_000)).toBeNull()
  })

  it('cada interruptor vale só para o seu tipo', () => {
    expect(gamePayload(game, { ...ON, music: false })).toEqual({ kind: 'game', name: 'Free Fire', started_at: 500 })
    expect(musicPayload(track, { ...ON, music: false }, 5_000)).toBeNull()
    expect(gamePayload(game, { ...ON, games: false })).toBeNull()
    expect(musicPayload(track, { ...ON, games: false }, 5_000)).toEqual({ kind: 'listening', app: 'Spotify', title: 'Corcovado', artist: 'Tom Jobim', album: 'Wave', position_ms: 4_000, duration_ms: 200_000 })
  })

  it('só o player: a faixa nem sai do celular', () => {
    expect(musicPayload(track, { ...ON, showTrack: false, showTime: false }, 5_000)).toEqual({ kind: 'listening', app: 'Spotify', details_hidden: true, position_ms: 4_000, duration_ms: 200_000, hide_time: true })
    expect(gamePayload(game, { ...ON, showTime: false })).toMatchObject({ hide_time: true })
  })

  it('item escondido não sai, e o jogo de mesmo nome do player não conta como ele', () => {
    const prefs = switchItem(noteItem(noteItem(ON, 'jogo', 'Free Fire', 1), 'musica', 'Free Fire', 2), 'jogo', 'Free Fire', false)
    expect(gamePayload(game, prefs)).toBeNull()
    expect(musicPayload({ ...track, app: 'Free Fire' }, prefs, 5_000)).not.toBeNull()
  })

  it('novos escondidos: só aparece depois que a pessoa liga', () => {
    const strict = { ...ON, newItemsShown: false }
    expect(gamePayload(game, strict)).toBeNull()
    const seen = noteItem(strict, 'jogo', 'Free Fire', 1)
    expect(gamePayload(game, seen)).toBeNull()
    expect(gamePayload(game, switchItem(seen, 'jogo', 'Free Fire', true))).not.toBeNull()
  })
})

describe('lista do que foi reconhecido', () => {
  it('ver de novo sobe na lista e mantém a escolha', () => {
    const hidden = switchItem(noteItem(ON, 'jogo', 'A', 1), 'jogo', 'A', false)
    const prefs = noteItem(noteItem(hidden, 'jogo', 'B', 2), 'jogo', 'A', 3)
    expect(prefs.items).toEqual([
      { kind: 'jogo', name: 'A', on: false, lastSeen: 3 },
      { kind: 'jogo', name: 'B', on: true, lastSeen: 2 }
    ])
  })

  it('cheia, esquece o mais antigo que aparece, nunca um escondido', () => {
    let prefs = switchItem(noteItem(ON, 'jogo', 'Escondido', 0), 'jogo', 'Escondido', false)
    for (let i = 1; i <= MAX_ITEMS + 5; i++) prefs = noteItem(prefs, 'jogo', `J${i}`, i)
    expect(prefs.items).toHaveLength(MAX_ITEMS)
    expect(prefs.items.at(-1)).toMatchObject({ name: 'Escondido', on: false })
    expect(prefs.items[0].name).toBe(`J${MAX_ITEMS + 5}`)
  })
})

describe('o que estava guardado', () => {
  const saved = { owner: 'u1', ...ON, showTrack: false, items: [{ kind: 'jogo', name: 'A', on: false, lastSeen: 1 }, { kind: 'app', name: 'Banco' }, null] }
  it('volta para a mesma conta, sem o lixo', () => {
    expect(savedPhonePrefs(saved, 'u1')).toEqual({ ...ON, showTrack: false, items: [{ kind: 'jogo', name: 'A', on: false, lastSeen: 1 }] })
  })
  it('outra conta no mesmo celular começa desligada', () => {
    expect(savedPhonePrefs(saved, 'u2')).toBe(PHONE_ACTIVITY_OFF)
    expect(savedPhonePrefs(null, 'u1')).toBe(PHONE_ACTIVITY_OFF)
    expect(savedPhonePrefs({ owner: 'u1', games: 'sim' }, 'u1')).toEqual(PHONE_ACTIVITY_OFF)
  })
})
