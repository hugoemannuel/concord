import { openBrowserAsync } from 'expo-web-browser'
import { Linking } from 'react-native'
import { openWeb } from './openWeb'

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }))

describe('abrir uma página da internet', () => {
  const openURL = jest.spyOn(Linking, 'openURL')
  beforeEach(() => openURL.mockReset().mockResolvedValue(undefined))

  it('abre por cima do app', async () => {
    jest.mocked(openBrowserAsync).mockResolvedValue({ type: 'opened' } as never)
    openWeb('https://exemplo.com/')
    await Promise.resolve()
    expect(openBrowserAsync).toHaveBeenCalledWith('https://exemplo.com/', expect.anything())
    expect(openURL).not.toHaveBeenCalled()
  })

  it('sem navegador que abra por cima, abre fora; e falhar em tudo não derruba o app', async () => {
    jest.mocked(openBrowserAsync).mockRejectedValue(new Error('sem navegador'))
    openURL.mockRejectedValue(new Error('nada abre'))
    openWeb('https://exemplo.com/')
    await new Promise((resolve) => setImmediate(resolve))
    expect(openURL).toHaveBeenCalledWith('https://exemplo.com/')
  })
})
