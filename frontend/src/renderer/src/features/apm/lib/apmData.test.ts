import { describe, expect, it } from 'vitest'
import { emptyEntry, failedEntry, loadedEntry, viewEntry } from './apmData'

describe('dados da aba durante a busca', () => {
  it('na primeira vez não há nada para mostrar', () => {
    expect(viewEntry(emptyEntry<number>(), 'a', 0)).toMatchObject({
      data: null,
      busy: true,
      stale: false,
      failed: false
    })
  })

  it('a atualização automática mantém o dado, sem marcar como velho', () => {
    const entry = loadedEntry('a', 0, 7, 1000)
    expect(viewEntry(entry, 'a', 0)).toEqual({
      data: 7,
      failed: false,
      busy: false,
      stale: false,
      at: 1000
    })
    expect(viewEntry(entry, 'a', 1)).toMatchObject({ data: 7, busy: true, stale: false })
  })

  it('trocar o período mantém o quadro, mas marca que é o de antes', () => {
    expect(viewEntry(loadedEntry('a', 0, 7, 1000), 'b', 0)).toMatchObject({
      data: 7,
      busy: true,
      stale: true
    })
  })

  it('falha ao atualizar fica com o dado; em outro período, não', () => {
    const entry = loadedEntry('a', 0, 7, 1000)
    expect(viewEntry(failedEntry(entry, 'a', 1), 'a', 1)).toEqual({
      data: 7,
      failed: true,
      busy: false,
      stale: false,
      at: 1000
    })
    expect(viewEntry(failedEntry(entry, 'b', 0), 'b', 0)).toMatchObject({
      data: null,
      failed: true
    })
    // Saiu do período que falhou: o aviso não vai junto.
    expect(viewEntry(failedEntry(entry, 'b', 0), 'a', 0).failed).toBe(false)
  })

  it('com o detalhe aberto, a lista fica guardada e parada', () => {
    expect(viewEntry(loadedEntry('a', 0, 7, 1000), null, 3)).toMatchObject({
      data: 7,
      busy: false,
      stale: false
    })
  })
})
