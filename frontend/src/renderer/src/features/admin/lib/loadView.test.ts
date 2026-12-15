import { describe, expect, it } from 'vitest'
import { loadView } from './loadView'

const ready = (data: string): { status: 'ready'; data: string } => ({ status: 'ready', data })

describe('loadView', () => {
  it('sem nada carregado: carregando e ocupado; sem chave, nada a buscar', () => {
    expect(loadView(null, 'u1', 0)).toEqual({ state: { status: 'loading' }, busy: true })
    expect(loadView(null, null, 0)).toEqual({ state: { status: 'loading' }, busy: false })
  })
  it('resposta de outra chave (velha) não aparece', () => {
    expect(loadView({ key: 'u1', version: 0, state: ready('ana') }, 'u2', 0)).toEqual({
      state: { status: 'loading' },
      busy: true
    })
  })
  it('recarregando a mesma chave: o dado fica na tela e marca ocupado até voltar', () => {
    const entry = { key: 'u1', version: 0, state: ready('ana') }
    expect(loadView(entry, 'u1', 1)).toEqual({ state: ready('ana'), busy: true })
    expect(loadView({ ...entry, version: 1 }, 'u1', 1)).toEqual({
      state: ready('ana'),
      busy: false
    })
  })
})
