import { EventEmitter } from 'events'
import { describe, expect, it, vi } from 'vitest'
import { leavesPage, onPageGone } from './setupNativeLive'

describe('onPageGone', () => {
  it('a página que transmite recarregou, fechou ou travou: a live para', () => {
    const reload = { isMainFrame: true, isSameDocument: false }
    for (const [name, detail] of [
      ['did-start-navigation', reload],
      ['destroyed', undefined],
      // Regressão: a tela seguia no ar com a janela do app morta.
      ['render-process-gone', undefined]
    ] as const) {
      const contents = new EventEmitter()
      const stop = vi.fn()
      onPageGone(contents as never, stop)
      contents.emit(name, detail)
      expect(stop, name).toHaveBeenCalledOnce()
    }
  })
})

describe('leavesPage', () => {
  it('recarregar a página acaba com a live; trocar de rota (#/) ou um iframe não', () => {
    expect(leavesPage({ isMainFrame: true, isSameDocument: false })).toBe(true)
    expect(leavesPage({ isMainFrame: true, isSameDocument: true })).toBe(false)
    expect(leavesPage({ isMainFrame: false, isSameDocument: false })).toBe(false)
  })
})
