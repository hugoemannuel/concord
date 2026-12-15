import { describe, expect, it } from 'vitest'
import { errorMessage, parseNickname } from './cs2'

describe('parseNickname', () => {
  it('aparado, com letras, números, - e _', () => {
    expect(parseNickname(' s1mple ')).toBe('s1mple')
    expect(parseNickname('Fal-k_N')).toBe('Fal-k_N')
  })

  it('fora disso, null', () => {
    for (const raw of ['', 'a', 'com espaço', 'a/b', '#tag', 'x'.repeat(33)]) {
      expect(parseNickname(raw)).toBeNull()
    }
  })
})

describe('errorMessage', () => {
  it('texto de cada código e o genérico', () => {
    expect(errorMessage('invalid_nickname')).toBe(
      'Confira o nickname da FACEIT (letras, números, - ou _).'
    )
    expect(errorMessage('faceit_not_found')).toBe('A FACEIT não achou esse nickname.')
    expect(errorMessage('disabled')).toBe('A integração com o CS2 está desligada no momento.')
    expect(errorMessage('rate_limited')).toBe(
      'A FACEIT pediu uma pausa. Tente de novo em instantes.'
    )
    expect(errorMessage()).toBe('Não deu para salvar agora. Tente de novo em instantes.')
  })
})
