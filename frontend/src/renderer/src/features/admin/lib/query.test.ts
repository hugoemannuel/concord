import { describe, expect, it } from 'vitest'
import { auditKey, auditPageQuery, auditPath, searchPath } from './query'

describe('searchPath', () => {
  it('manda a busca e a página', () => {
    expect(searchPath('/admin/usuarios', 'ana maria', 2)).toBe(
      '/admin/usuarios?q=ana+maria&pagina=2'
    )
  })
  it('sem busca, só a página; espaços nas pontas saem', () => {
    expect(searchPath('/admin/usuarios', '   ', 1)).toBe('/admin/usuarios?pagina=1')
    expect(searchPath('/admin/usuarios', ' @ana ', 1)).toBe('/admin/usuarios?q=%40ana&pagina=1')
  })
})

describe('auditPath', () => {
  it('sem filtro, sem query string', () => {
    expect(auditPath('/admin/auditoria', {})).toBe('/admin/auditoria')
  })
  it('só os filtros preenchidos; antes = id da última', () => {
    expect(auditPath('/admin/auditoria', { actor: 'u1', action: '', before: 42 })).toBe(
      '/admin/auditoria?ator=u1&antes=42'
    )
    expect(auditPath('/admin/auditoria', { action: 'usuario.suspender' })).toBe(
      '/admin/auditoria?acao=usuario.suspender'
    )
  })
})

describe('auditPageQuery', () => {
  const key = auditKey('u1', 'usuario.suspender')
  it('a 1ª página vai sem cursor', () => {
    expect(auditPageQuery(key, 1, [{ id: 9 }])).toEqual({
      actor: 'u1',
      action: 'usuario.suspender',
      before: undefined
    })
  })
  it('as seguintes passam o id da última entrada', () => {
    expect(auditPageQuery(auditKey('', ''), 2, [{ id: 9 }, { id: 4 }])).toEqual({
      actor: '',
      action: '',
      before: 4
    })
  })
})
