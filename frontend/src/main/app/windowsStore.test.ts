import { describe, expect, it } from 'vitest'
import { isWindowsStore, STORE_UPDATES_URL, storePageUrl } from './windowsStore'

describe('isWindowsStore', () => {
  it('só no Windows e só com o app dentro do pacote MSIX/AppX', () => {
    expect(isWindowsStore({ platform: 'win32', windowsStore: true })).toBe(true)
    expect(isWindowsStore({ platform: 'win32', windowsStore: undefined })).toBe(false)
    expect(isWindowsStore({ platform: 'win32' })).toBe(false)
    expect(isWindowsStore({ platform: 'linux', windowsStore: true })).toBe(false)
  })
})

describe('storePageUrl', () => {
  it('abre a página do produto pelo ID da loja', () => {
    expect(storePageUrl('9NBLGGH4R32N')).toBe('ms-windows-store://pdp/?ProductId=9NBLGGH4R32N')
    expect(storePageUrl(' 9nblggh4r32n ')).toBe('ms-windows-store://pdp/?ProductId=9NBLGGH4R32N')
  })

  it('sem ID (ou inválido) abre Downloads e atualizações da loja', () => {
    expect(storePageUrl('')).toBe(STORE_UPDATES_URL)
    expect(storePageUrl('9NBLGGH4R32N&x=1')).toBe(STORE_UPDATES_URL)
    expect(storePageUrl('curto')).toBe(STORE_UPDATES_URL)
    expect(STORE_UPDATES_URL).toBe('ms-windows-store://downloadsandupdates')
  })
})
