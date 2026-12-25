import { afterEach, describe, expect, it, vi } from 'vitest'

const ipc = vi.hoisted(() => ({ invoke: vi.fn(async () => ({ status: 'cancelled' })) }))
vi.mock('electron', () => ({ ipcRenderer: ipc }))

import { nativeLiveApi } from './nativeLiveApi'

describe('nativeLiveApi.pick', () => {
  afterEach(() => vi.unstubAllGlobals())

  // Um script injetado na página não abre o seletor, que libera as miniaturas da área de trabalho.
  it('só abre o seletor logo depois de um clique, como o getDisplayMedia', async () => {
    vi.stubGlobal('navigator', { userActivation: { isActive: false } })
    await expect(nativeLiveApi.pick()).rejects.toThrow()
    expect(ipc.invoke).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', { userActivation: { isActive: true } })
    await expect(nativeLiveApi.pick()).resolves.toEqual({ status: 'cancelled' })
    expect(ipc.invoke).toHaveBeenCalledExactlyOnceWith('native-live:pick')
  })
})
