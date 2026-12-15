import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  DEFAULT_APP_SOUNDS,
  resolveSound,
  type AppSoundSettings,
  type ResolvedSound
} from '../../appsounds/lib/choice'
import { packSound } from '../../appsounds/lib/packs'
import { setSeasonClock } from './natalSeason'
import { withNatalPack } from './natalSounds'

const FILE = '/api/app-sounds/8f14e45f-ceea-4e7a-9f6b-1f3a2b4c5d6e'
const settings = (over: Partial<AppSoundSettings> = {}): AppSoundSettings => ({ ...DEFAULT_APP_SOUNDS, ...over })
/** O que a pessoa ouve no evento, com o Natal valendo. */
const heard = (event: 'mention' | 'mute', s: AppSoundSettings, custom = {}): ResolvedSound =>
  resolveSound(event, withNatalPack(s, true), custom, '/api')

describe('sons de Natal para quem usa o pacote padrão', () => {
  beforeAll(() => setSeasonClock(() => new Date(2026, 11, 20)))
  afterAll(() => setSeasonClock(null))

  it('no pacote padrão, com o Natal valendo, toca o pacote Natal sem mexer no resto', () => {
    const mine = settings({ volume: 80, events: { mute: 'off' } })
    expect(withNatalPack(mine, true)).toEqual({ pack: 'natal', volume: 80, events: { mute: 'off' } })
    expect(mine.pack).toBe('salinha')
  })

  it('fora do Natal (tema desligado ou sons desligados) nada muda', () => {
    const mine = settings()
    expect(withNatalPack(mine, false)).toBe(mine)
  })

  it('quem escolheu outro pacote continua com o dele', () => {
    const mine = settings({ pack: 'marimba' })
    expect(withNatalPack(mine, true)).toBe(mine)
    expect(heard('mention', mine)).toEqual({ kind: 'notes', notes: packSound('marimba', 'mention'), gain: 1 })
  })

  it('evento sem ajuste toca o clipe de Natal', () => {
    expect(heard('mention', settings())).toMatchObject({ kind: 'clip', key: 'pack:natal:mention' })
  })

  it('o ajuste por evento da pessoa vence o Natal: outro pacote, áudio próprio ou "Sem som"', () => {
    expect(heard('mention', settings({ events: { mention: 'cristal' } }))).toMatchObject({
      kind: 'notes',
      notes: packSound('cristal', 'mention')
    })
    expect(heard('mention', settings({ events: { mention: 'custom' } }), { mention: FILE })).toMatchObject({
      kind: 'file',
      src: FILE
    })
    expect(heard('mention', settings({ events: { mention: 'off' } }))).toEqual({ kind: 'off' })
    // O evento ao lado, sem ajuste, segue no Natal.
    expect(heard('mute', settings({ events: { mention: 'off' } }))).toMatchObject({ kind: 'clip' })
  })

  it('quem escolheu de volta o som padrão num evento ouve o padrão nele', () => {
    expect(heard('mention', settings({ events: { mention: 'salinha' } }))).toEqual({
      kind: 'notes',
      notes: packSound('salinha', 'mention'),
      gain: 1
    })
  })

  it('volume zero continua em silêncio', () => {
    expect(heard('mention', settings({ volume: 0 }))).toEqual({ kind: 'off' })
  })
})
