import { afterEach, describe, expect, it, vi } from 'vitest'
import { isStoreBuild, openStoreUpdate } from './storeUpdate'

describe('isStoreBuild', () => {
  it('só o build do pacote da Microsoft Store (VITE_SALINHA_STORE=1)', () => {
    expect(isStoreBuild('1')).toBe(true)
    expect(isStoreBuild('')).toBe(false)
    expect(isStoreBuild(undefined)).toBe(false)
    expect(isStoreBuild('true')).toBe(false)
  })
})

describe('openStoreUpdate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('pede ao main para abrir a loja, sem marcar download nem encerrar a chamada', () => {
    const updates = { install: vi.fn(), checkNow: vi.fn() }
    vi.stubGlobal('window', { api: { updates } })
    openStoreUpdate()
    expect(updates.install).toHaveBeenCalledOnce()
    expect(updates.checkNow).not.toHaveBeenCalled()
  })

  it('sem a ponte do Electron não faz nada', () => {
    vi.stubGlobal('window', {})
    expect(() => openStoreUpdate()).not.toThrow()
  })
})
