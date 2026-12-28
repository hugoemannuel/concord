import { describe, expect, it } from 'vitest'
import { fileTooLarge } from './fileTooLarge'

const MB = 1024 * 1024

describe('fileTooLarge', () => {
  it('diz que é grande demais, quanto tem e o limite', () => {
    expect(fileTooLarge(10 * MB, 'esse GIF', 19.4 * MB)).toBe('Arquivo muito grande: esse GIF tem 19,4 MB e o limite é 10 MB.')
  })

  it('recusado por pouco não aparece com o tamanho do limite', () => {
    expect(fileTooLarge(10 * MB, 'essa imagem', 10 * MB + 1)).toBe('Arquivo muito grande: essa imagem tem 10,1 MB e o limite é 10 MB.')
  })

  it('sem o tamanho (recusa do servidor), diz só o limite', () => {
    expect(fileTooLarge(10 * MB)).toBe('Arquivo muito grande: o limite é 10 MB.')
  })
})
