import { expect, it } from 'vitest'
import { askPhrase } from './askPhrase'

it('a frase leva o endereço solto no fim da linha e pede ajuda se a IA não conseguir', () => {
  const [ask, help] = askPhrase('https://app/mcp').split('\n')
  // Nada grudado no endereço: um ponto ali viraria parte do link.
  expect(ask).toMatch(/ https:\/\/app\/mcp$/)
  expect(help).toContain('passo a passo')
})
