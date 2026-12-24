import { SOUNDS } from '../../call/lib/sounds/soundNotes'
import {
  choiceFor,
  customSoundSrc,
  DEFAULT_APP_SOUNDS,
  hasOwnChoice,
  normalizeAppSounds,
  resolveSound,
  withChoice,
  type AppSoundSettings
} from './choice'
import { packSound } from './packs'

const FILE = '/api/app-sounds/8f14e45f-ceea-4e7a-9f6b-1f3a2b4c5d6e'
const settings = (over: Partial<AppSoundSettings> = {}): AppSoundSettings => ({
  ...DEFAULT_APP_SOUNDS,
  ...over
})

describe('resolveSound', () => {
  it('sem nada escolhido: os sons de sempre, no volume de sempre', () => {
    expect(resolveSound('mention', settings(), {}, '/api')).toEqual({
      kind: 'notes',
      notes: SOUNDS.mention,
      gain: 1
    })
  })

  it('o pacote vale para todos os eventos; o volume vira ganho', () => {
    const r = resolveSound('mute', settings({ pack: 'cristal', volume: 150 }), {}, '/api')
    expect(r).toEqual({ kind: 'notes', notes: packSound('cristal', 'mute'), gain: 1.5 })
  })

  it('o ajuste do evento vence o pacote', () => {
    const s = settings({ pack: 'cristal', events: { mute: 'bolhas' } })
    expect(resolveSound('mute', s, {}, '/api')).toMatchObject({ notes: packSound('bolhas', 'mute') })
  })

  it('"Sem som" e volume zero silenciam', () => {
    expect(resolveSound('mute', settings({ events: { mute: 'off' } }), {}, '/api')).toEqual({ kind: 'off' })
    expect(resolveSound('mute', settings({ volume: 0 }), {}, '/api')).toEqual({ kind: 'off' })
  })

  it('áudio próprio toca o arquivo, com o som do pacote de reserva', () => {
    const s = settings({ pack: 'marimba', events: { knock: 'custom' } })
    expect(resolveSound('knock', s, { knock: FILE }, 'http://host:8080/api')).toEqual({
      kind: 'file',
      src: `http://host:8080${FILE}`,
      gain: 1,
      fallback: packSound('marimba', 'knock')
    })
  })

  it('"custom" sem arquivo (apagado em outro aparelho) cai no pacote', () => {
    const s = settings({ pack: 'marimba', events: { knock: 'custom' } })
    expect(resolveSound('knock', s, {}, '/api')).toMatchObject({ kind: 'notes', notes: packSound('marimba', 'knock') })
  })
})

describe('customSoundSrc', () => {
  it('só aceita o caminho que o servidor grava', () => {
    expect(customSoundSrc(FILE, '/api')).toBe(FILE)
    expect(customSoundSrc('https://outro.site/x.mp3', '/api')).toBeNull()
    expect(customSoundSrc('/api/app-sounds/../segredo', '/api')).toBeNull()
    expect(customSoundSrc(undefined, '/api')).toBeNull()
  })
})

describe('choiceFor e withChoice', () => {
  it('sem ajuste o evento segue o pacote; escolher "pack" tira o ajuste', () => {
    const s = settings()
    expect(choiceFor('mute', s)).toBe('pack')
    const set = withChoice(s, 'mute', 'off')
    expect(choiceFor('mute', set)).toBe('off')
    expect(set).not.toBe(s)
    expect(withChoice(set, 'mute', 'pack').events).toEqual({})
  })
})

describe('hasOwnChoice', () => {
  it('só quando a pessoa ajustou esse evento ou zerou o volume', () => {
    expect(hasOwnChoice('liveStart', settings())).toBe(false)
    expect(hasOwnChoice('liveStart', settings({ pack: 'marimba' }))).toBe(false)
    expect(hasOwnChoice('liveStart', settings({ events: { liveEnd: 'off' } }))).toBe(false)
    expect(hasOwnChoice('liveStart', settings({ events: { liveStart: 'off' } }))).toBe(true)
    expect(hasOwnChoice('liveStart', settings({ events: { liveStart: 'marimba' } }))).toBe(true)
    expect(hasOwnChoice('liveStart', settings({ events: { liveStart: 'custom' } }))).toBe(true)
    expect(hasOwnChoice('liveStart', settings({ volume: 0 }))).toBe(true)
  })
})

describe('normalizeAppSounds', () => {
  it('limpa o que veio do servidor: evento desconhecido sai, volume fica entre 0 e 200', () => {
    expect(
      normalizeAppSounds({
        pack: 'bolhas',
        volume: 999,
        events: { mute: 'off', levelChime: 'off' },
        custom: { knock: FILE, nada: FILE }
      })
    ).toEqual({
      settings: { pack: 'bolhas', volume: 200, events: { mute: 'off' } },
      custom: { knock: FILE }
    })
  })

  it('resposta vazia ou quebrada vira o padrão', () => {
    expect(normalizeAppSounds({})).toEqual({ settings: DEFAULT_APP_SOUNDS, custom: {} })
    expect(normalizeAppSounds({ volume: -5, pack: 3 }).settings).toMatchObject({ volume: 0, pack: 'salinha' })
  })
})

// Depois da temporada o pacote Natal sai da lista. Quem o tinha num evento (ou
// tem um pacote de uma versão mais nova) ouve o pacote que escolheu, e o
// seletor mostra isso.
describe('escolha de um pacote que não existe (mais) na lista', () => {
  it('no evento, vale o pacote da pessoa, e o seletor mostra "do pacote"', () => {
    const s = settings({ pack: 'fliperama', events: { mention: 'natal' } })
    expect(resolveSound('mention', s, {}, '/api')).toEqual({
      kind: 'notes',
      notes: packSound('fliperama', 'mention'),
      gain: 1
    })
    expect(choiceFor('mention', s)).toBe('pack')
  })

  it('"Sem som" e "Meu áudio" não são pacotes: continuam valendo', () => {
    expect(choiceFor('mention', settings({ events: { mention: 'off' } }))).toBe('off')
    expect(choiceFor('mention', settings({ events: { mention: 'custom' } }))).toBe('custom')
  })
})
