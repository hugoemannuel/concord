import { describe, expect, it } from 'vitest'
import { duelo, seat, vagas } from './fixtures.test-utils'
import { canCancel, manageKind } from './manage'
import type { Viewer } from './matches'

const v = (userId: string | null, manages: string[] = []): Viewer => ({ userId, serverIds: manages, manages })

describe('manageKind', () => {
  const m = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio')] })
  it('quem publicou cancela; quem pegou lugar sai; capitã do lado B desfaz', () => {
    expect(manageKind(m, v('ana'))).toBe('cancel')
    expect(manageKind(m, v('caio'))).toBe('release')
    expect(manageKind(duelo(true), v('bia'))).toBe('undo')
  })
  it('quem gerencia o servidor que publicou também remove, sem ter publicado', () => {
    expect(manageKind(m, v('mod', ['toca']))).toBe('cancel')
  })
  it('de fora: nada (gerenciar outro servidor não conta)', () => {
    expect(manageKind(m, v('zeca'))).toBeNull()
    expect(manageKind(m, v('zeca', ['cla']))).toBeNull()
    expect(manageKind(m, v(null))).toBeNull()
  })
})

describe('canCancel', () => {
  it('quem publicou e quem gerencia o servidor da partida', () => {
    expect(canCancel(vagas(), v('ana'))).toBe(true)
    expect(canCancel(vagas(), v('mod', ['toca']))).toBe(true)
  })
  it('os outros não; nem partida que já acabou', () => {
    expect(canCancel(vagas(), v('zeca', ['cla']))).toBe(false)
    expect(canCancel(vagas(), v(null))).toBe(false)
    expect(canCancel(vagas({ status: 'cancelled' }), v('ana'))).toBe(false)
  })
})
