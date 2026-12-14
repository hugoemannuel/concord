import { Linking } from 'react-native'
import { openInstaller } from './openInstaller'

afterEach(() => {
  jest.restoreAllMocks()
})

describe('openInstaller', () => {
  it('abre o link fora do app', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
    openInstaller('https://exemplo.com/instalar.bat')
    expect(openURL).toHaveBeenCalledWith('https://exemplo.com/instalar.bat')
  })

  it('sem app para abrir o link, não quebra', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('sem navegador'))
    expect(() => openInstaller('https://exemplo.com/instalar.bat')).not.toThrow()
    await Promise.resolve()
  })
})
