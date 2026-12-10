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
