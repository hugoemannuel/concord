import { describe, expect, it } from 'vitest'
import { suggestedName } from './topicName'

describe('suggestedName', () => {
  it.each([
    ['vazio quando não há texto', undefined, ''],
    ['o texto da mensagem, numa linha', 'Bora\n marcar o  churrasco?', 'Bora marcar o churrasco?'],
    ['sem a formatação', '**Bora** marcar', 'Bora marcar'],
    ['mensagem só com emoji personalizado', '<:0b4c2f3e-0000-4000-8000-000000000000>', '']
  ])('%s', (_, text, want) => {
    expect(suggestedName(text)).toBe(want)
  })

  it('texto longo corta na palavra', () => {
    const name = suggestedName('palavra '.repeat(20))
    expect(name.length).toBeLessThanOrEqual(60)
    expect(name.endsWith('palavra')).toBe(true)
  })
})
