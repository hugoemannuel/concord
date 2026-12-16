import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  openExternal: vi.fn<(url: string) => Promise<void>>(async () => {})
}))

vi.mock('electron', () => ({ shell: { openExternal: h.openExternal } }))
vi.mock('./updateLog', () => ({ logUpdate: vi.fn() }))

const realPlatform = process.platform

beforeEach(() => {
  vi.resetModules()
  h.openExternal.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(process, 'platform', { value: realPlatform })
  Reflect.deleteProperty(process, 'windowsStore')
})

describe('storeUpdates', () => {
  it('a loja atualiza só o app de dentro do pacote MSIX/AppX', async () => {
    const { storeManagesUpdates } = await import('./storeUpdates')
    Object.defineProperty(process, 'platform', { value: 'win32' })
    expect(storeManagesUpdates()).toBe(false)
    Object.defineProperty(process, 'windowsStore', { value: true, configurable: true })
    expect(storeManagesUpdates()).toBe(true)
  })

  it('abre a página do produto com o ID embutido no build', async () => {
    vi.stubGlobal('__SALINHA_STORE_PRODUCT_ID__', '9NBLGGH4R32N')
    const { openStorePage } = await import('./storeUpdates')
    openStorePage()
    expect(h.openExternal).toHaveBeenCalledWith('ms-windows-store://pdp/?ProductId=9NBLGGH4R32N')
  })

  it('sem ID abre Downloads e atualizações; falha só vai para o log', async () => {
    vi.stubGlobal('__SALINHA_STORE_PRODUCT_ID__', '')
    h.openExternal.mockRejectedValueOnce(new Error('sem loja'))
    const { openStorePage } = await import('./storeUpdates')
    const { logUpdate } = await import('./updateLog')
    openStorePage()
    expect(h.openExternal).toHaveBeenCalledWith('ms-windows-store://downloadsandupdates')
    await vi.waitFor(() => expect(logUpdate).toHaveBeenCalled())
  })
})
