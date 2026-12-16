import { describe, expect, it } from 'vitest'
import { isTeamPath } from './teamArea'

describe('isTeamPath', () => {
  it.each([
    '/time',
    '/time/denuncias',
    '/admin',
    '/admin/usuarios',
    '/observabilidade',
    '/observabilidade/erros'
  ])('%s é da área do time', (path) => {
    expect(isTeamPath(path)).toBe(true)
  })

  it.each(['/', '/friends', '/melhorias', '/melhorias/servidores-de-jogos', '/timeline', '/servers/s1'])(
    '%s não é',
    (path) => {
      expect(isTeamPath(path)).toBe(false)
    }
  )
})
