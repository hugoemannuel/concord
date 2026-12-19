import { describe, expect, it } from 'vitest'
import { errorText } from './errorText'

describe('errorText', () => {
  it('maiúscula no começo e ponto no fim', () => {
    expect(errorText(new Error('não há lugar livre nesta partida'), 'x')).toBe('Não há lugar livre nesta partida.')
    expect(errorText(new Error('Pronto!'), 'x')).toBe('Pronto!')
  })
  it('sem mensagem, o texto padrão', () => {
    expect(errorText(new Error(''), 'Não deu certo.')).toBe('Não deu certo.')
    expect(errorText('x', 'Não deu certo.')).toBe('Não deu certo.')
  })
})
