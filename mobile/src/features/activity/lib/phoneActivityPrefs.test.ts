import { gamePayload, MAX_ITEMS, noteItem, PHONE_ACTIVITY_DEFAULT, PHONE_ACTIVITY_OFF, savedPhonePrefs, switchItem, type PhoneActivityPrefs } from './phoneActivityPrefs'

const ON: PhoneActivityPrefs = PHONE_ACTIVITY_DEFAULT
const game = { name: 'Free Fire', startedAt: 500 }

describe('o que sai do celular', () => {
  it('ninguém na conta, ou o interruptor desligado: nada', () => {
    expect(gamePayload(game, PHONE_ACTIVITY_OFF)).toBeNull()
    expect(gamePayload(game, { ...ON, games: false })).toBeNull()
  })

  it('o jogo sai com o começo; o tempo, só se a pessoa quer', () => {
    expect(gamePayload(game, ON)).toEqual({ kind: 'game', name: 'Free Fire', started_at: 500 })
    expect(gamePayload(game, { ...ON, showTime: false })).toMatchObject({ hide_time: true })
  })

  it('jogo escondido não sai', () => {
    expect(gamePayload(game, switchItem(noteItem(ON, 'Free Fire', 1), 'Free Fire', false))).toBeNull()
  })

  it('novos escondidos: só aparece depois que a pessoa liga', () => {
    const strict = { ...ON, newItemsShown: false }
    expect(gamePayload(game, strict)).toBeNull()
    const seen = noteItem(strict, 'Free Fire', 1)
    expect(gamePayload(game, seen)).toBeNull()
    expect(gamePayload(game, switchItem(seen, 'Free Fire', true))).not.toBeNull()
  })
})

describe('lista do que foi reconhecido', () => {
  it('ver de novo sobe na lista e mantém a escolha', () => {
    const hidden = switchItem(noteItem(ON, 'A', 1), 'A', false)
    const prefs = noteItem(noteItem(hidden, 'B', 2), 'A', 3)
    expect(prefs.items).toEqual([
      { name: 'A', on: false, lastSeen: 3 },
      { name: 'B', on: true, lastSeen: 2 }
    ])
  })

  it('cheia, esquece o mais antigo que aparece, nunca um escondido', () => {
    let prefs = switchItem(noteItem(ON, 'Escondido', 0), 'Escondido', false)
    for (let i = 1; i <= MAX_ITEMS + 5; i++) prefs = noteItem(prefs, `J${i}`, i)
    expect(prefs.items).toHaveLength(MAX_ITEMS)
    expect(prefs.items.at(-1)).toMatchObject({ name: 'Escondido', on: false })
    expect(prefs.items[0].name).toBe(`J${MAX_ITEMS + 5}`)
  })
})

describe('o que estava guardado', () => {
  it('conta sem nada guardado começa ligada, e o que é novo aparece na hora', () => {
    for (const raw of [null, 'lixo', {}]) expect(savedPhonePrefs(raw)).toEqual({ games: true, showTime: true, newItemsShown: true, told: false, items: [] })
  })

  it('o que a pessoa desligou continua desligado', () => {
    const off = { games: false, showTime: false, newItemsShown: false, told: true, items: [] }
    expect(savedPhonePrefs(off)).toEqual(off)
  })

  it('a lista volta sem o lixo', () => {
    const hidden = { name: 'A', on: false, lastSeen: 1 }
    expect(savedPhonePrefs({ items: [hidden, { on: true }, null] }).items).toEqual([hidden])
  })

  it('ficha do APK de teste, que também guardava a música: as escolhas do jogo ficam, e player não vira jogo', () => {
    const old = {
      games: false,
      music: true,
      showTime: false,
      showTrack: false,
      newItemsShown: false,
      told: true,
      items: [
        { kind: 'musica', name: 'Spotify', on: true, lastSeen: 2 },
        { kind: 'jogo', name: 'Free Fire', on: false, lastSeen: 1 }
      ]
    }
    expect(savedPhonePrefs(old)).toEqual({ games: false, showTime: false, newItemsShown: false, told: true, items: [{ name: 'Free Fire', on: false, lastSeen: 1 }] })
  })
})
