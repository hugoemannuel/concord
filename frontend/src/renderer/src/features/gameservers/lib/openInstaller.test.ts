import { afterEach, describe, expect, it, vi } from 'vitest'
import { openInstaller } from './openInstaller'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('openInstaller', () => {
  it('abre o link fora do app, sem dar acesso à janela da Salinha', () => {
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    openInstaller('https://exemplo.com/instalar.bat')
    expect(open).toHaveBeenCalledWith('https://exemplo.com/instalar.bat', '_blank', 'noopener,noreferrer')
  })
})
