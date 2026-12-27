import { describe, expect, it } from 'vitest'
import {
  hasOtherListener,
  parseXpPauseReason,
  resolveXpPauseReason,
  xpPauseLabel
} from './xpPause'

describe('parseXpPauseReason', () => {
  it('aceita motivos válidos e rejeita o resto', () => {
    expect(parseXpPauseReason('muted')).toBe('muted')
    expect(parseXpPauseReason('no_listeners')).toBe('no_listeners')
    expect(parseXpPauseReason('afk')).toBe('afk')
    expect(parseXpPauseReason('calling')).toBe('calling')
    expect(parseXpPauseReason('outro')).toBeNull()
    expect(parseXpPauseReason(null)).toBeNull()
    expect(parseXpPauseReason(123)).toBeNull()
  })
})

describe('hasOtherListener', () => {
  it('retorna true quando há outro participante ouvindo', () => {
    expect(hasOtherListener([{ id: 'ana' }], {}, 'eu')).toBe(true)
    expect(hasOtherListener([{ id: 'eu' }, { id: 'ana' }], undefined, 'eu')).toBe(true)
    expect(hasOtherListener([{ id: 'ana' }], { ana: { deafened: false } }, 'eu')).toBe(true)
  })

  it('retorna false quando está sozinho ou só há ensurdecidos', () => {
    expect(hasOtherListener([], {}, 'eu')).toBe(false)
    expect(hasOtherListener([{ id: 'eu' }], {}, 'eu')).toBe(false)
    expect(hasOtherListener([{ id: 'ana' }], { ana: { deafened: true } }, 'eu')).toBe(false)
    expect(
      hasOtherListener(
        [{ id: 'ana' }, { id: 'bia' }],
        { ana: { deafened: true }, bia: { deafened: true } },
        'eu'
      )
    ).toBe(false)
  })
})

describe('resolveXpPauseReason', () => {
  const base = { active: true, muted: false, deafened: false, hasListener: true, serverReason: null }

  it('respeita a prioridade: calling > muted/deafened > no_listeners > serverReason', () => {
    expect(
      resolveXpPauseReason({ active: false, muted: true, deafened: true, hasListener: false, serverReason: 'afk' })
    ).toBe('calling')
    expect(
      resolveXpPauseReason({ ...base, muted: true, hasListener: false, serverReason: 'afk' })
    ).toBe('muted')
    expect(
      resolveXpPauseReason({ ...base, deafened: true, hasListener: false, serverReason: 'afk' })
    ).toBe('muted')
    expect(resolveXpPauseReason({ ...base, hasListener: false, serverReason: 'afk' })).toBe(
      'no_listeners'
    )
    expect(resolveXpPauseReason({ ...base, serverReason: 'afk' })).toBe('afk')
    expect(resolveXpPauseReason(base)).toBeNull()
  })
})

describe('xpPauseLabel', () => {
  it('devolve os textos aprovados para cada motivo', () => {
    expect(xpPauseLabel('muted')).toBe('XP pausado (mutado)')
    expect(xpPauseLabel('no_listeners')).toBe('XP pausado (sem ouvintes)')
    expect(xpPauseLabel('afk')).toBe('XP pausado (inativo)')
    expect(xpPauseLabel('calling')).toBe('XP pausado')
  })
})
