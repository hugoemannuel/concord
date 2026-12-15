import { describe, expect, it } from 'vitest'
import { nextAnnouncement } from './nextAnnouncement'

const a = { id: 'a' }
const b = { id: 'b' }

describe('nextAnnouncement', () => {
  it('o primeiro da lista que ainda não foi visto', () => {
    expect(nextAnnouncement([a, b], [])).toBe(a)
    expect(nextAnnouncement([a, b], ['a'])).toBe(b)
  })

  it('nada pendente', () => {
    expect(nextAnnouncement([a], ['a'])).toBeNull()
    expect(nextAnnouncement([], [])).toBeNull()
  })
})

describe('nextAnnouncement com condição', () => {
  const ctx = { apoioOpen: false, natalOn: false }
  const soComApoio = { id: 'apoio', available: (c: { apoioOpen: boolean }) => c.apoioOpen }

  it('fora da condição fica de fora (e não trava os seguintes)', () => {
    expect(nextAnnouncement([soComApoio, b], [], ctx)).toBe(b)
  })

  it('dentro da condição aparece na ordem', () => {
    expect(nextAnnouncement([soComApoio, b], [], { apoioOpen: true, natalOn: false })).toBe(soComApoio)
  })
})
