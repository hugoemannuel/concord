const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }))

import { Linking } from 'react-native'
import { openLink } from './openLink'

const TOKEN = 'a'.repeat(43)
const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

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

  it('link de bot e de plugin nosso abre no app; o de outro site, no navegador', () => {
    openLink(`https://app-salinha.bhrx.com.br/bots/${ID}/adicionar`)
    openLink(`https://app-salinha.bhrx.com.br/plugins/${ID}`)
    openLink(`https://outro.test/plugins/${ID}`)
    expect(mockPush.mock.calls).toEqual([[`/bots/${ID}/adicionar`], [`/plugins/${ID}`]])
    expect(openURL.mock.calls).toEqual([[`https://outro.test/plugins/${ID}`]])
  })

  it('o mesmo caminho em outro site vai para o navegador', () => {
    const other = `https://exemplo.com/visitante/${TOKEN}`
    openLink(other)
    expect(mockPush).not.toHaveBeenCalled()
    expect(openURL).toHaveBeenCalledWith(other)
  })
})
