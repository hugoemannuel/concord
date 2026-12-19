import { describe, expect, it } from 'vitest'
import { duelo, seat, vagas } from './fixtures.test-utils'
import { manageKind } from './manage'

describe('manageKind', () => {
  const m = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio')] })
  it('quem publicou cancela; quem pegou lugar sai; capitã do lado B desfaz', () => {
    expect(manageKind(m, 'ana')).toBe('cancel')
    expect(manageKind(m, 'caio')).toBe('release')
    expect(manageKind(duelo(true), 'bia')).toBe('undo')
  })
  it('de fora: nada', () => {
    expect(manageKind(m, 'zeca')).toBeNull()
    expect(manageKind(m, null)).toBeNull()
  })
})
