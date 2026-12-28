const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }))

import { Linking } from 'react-native'
import { openLink } from './openLink'

const TOKEN = 'a'.repeat(43)

describe('link tocado numa mensagem', () => {
  let openURL: jest.SpyInstance
  beforeEach(() => {
    mockPush.mockClear()
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  })

  it('convite de visitante nosso abre no app', () => {
    openLink(`https://app-salinha.bhrx.com.br/visitante/${TOKEN}`)
    expect(mockPush).toHaveBeenCalledWith(`/visitante/${TOKEN}`)
    expect(openURL).not.toHaveBeenCalled()
  })

  it('o mesmo caminho em outro site vai para o navegador', () => {
    const other = `https://exemplo.com/visitante/${TOKEN}`
    openLink(other)
    expect(mockPush).not.toHaveBeenCalled()
    expect(openURL).toHaveBeenCalledWith(other)
  })
})
