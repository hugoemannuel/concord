import { router } from 'expo-router'
import { Linking } from 'react-native'
import { openLink } from './openLink'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

it('link de bot e de plugin nosso abre no app; o resto, no navegador', () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  openLink(`https://app-salinha.bhrx.com.br/bots/${ID}/adicionar`)
  openLink(`https://app-salinha.bhrx.com.br/plugins/${ID}`)
  openLink(`https://outro.test/plugins/${ID}`)
  expect(jest.mocked(router.push).mock.calls).toEqual([[`/bots/${ID}/adicionar`], [`/plugins/${ID}`]])
  expect(openURL.mock.calls).toEqual([[`https://outro.test/plugins/${ID}`]])
})
