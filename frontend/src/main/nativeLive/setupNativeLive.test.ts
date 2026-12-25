import { describe, expect, it } from 'vitest'
import { leavesPage } from './setupNativeLive'

describe('leavesPage', () => {
  it('recarregar a página acaba com a live; trocar de rota (#/) ou um iframe não', () => {
    expect(leavesPage({ isMainFrame: true, isSameDocument: false })).toBe(true)
    expect(leavesPage({ isMainFrame: true, isSameDocument: true })).toBe(false)
    expect(leavesPage({ isMainFrame: false, isSameDocument: false })).toBe(false)
  })
})
