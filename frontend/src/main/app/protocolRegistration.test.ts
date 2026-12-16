import { describe, expect, it } from 'vitest'
import { protocolRegistration } from './protocolRegistration'

const installed = {
  platform: 'win32' as NodeJS.Platform,
  packaged: true,
  portable: false,
  windowsStore: false,
  argv: ['C:\\Salinha\\Salinha.exe'],
  execPath: 'C:\\Salinha\\Salinha.exe'
}

describe('protocolRegistration (salinha:// no sistema)', () => {
  it('instalado no Windows e no macOS: registra o próprio executável', () => {
    expect(protocolRegistration(installed)).toEqual([])
    expect(protocolRegistration({ ...installed, platform: 'darwin' })).toEqual([])
  })

  it('pacote da Microsoft Store: quem registra é o manifesto (nada aqui)', () => {
    expect(protocolRegistration({ ...installed, windowsStore: true })).toBeNull()
  })

  it('portable: não registra um .exe de pasta temporária', () => {
    expect(protocolRegistration({ ...installed, portable: true })).toBeNull()
  })

  it('Linux instalado: o .desktop registra', () => {
    expect(protocolRegistration({ ...installed, platform: 'linux' })).toBeNull()
  })

  it('dev no Windows: electron.exe com o caminho do app nos args', () => {
    const dev = { ...installed, packaged: false, argv: ['electron.exe', '.'], execPath: 'electron.exe' }
    const result = protocolRegistration(dev)
    expect(result?.[0]).toBe('electron.exe')
    expect(result?.[1]).toHaveLength(1)
    expect(protocolRegistration({ ...dev, argv: ['electron.exe'] })).toBeNull()
    expect(protocolRegistration({ ...dev, platform: 'linux' })).toBeNull()
  })
})
