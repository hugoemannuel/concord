import { insertedPiece, longPaste } from './longPaste'
import { charCounter } from './messageLimit'

const long = 'a'.repeat(4001)

describe('texto colado longo', () => {
  it('acha o trecho que entrou no começo, no meio e no fim', () => {
    expect(insertedPiece('oi gente', 'oi minha gente')).toBe('minha ')
    expect(insertedPiece('', 'oi')).toBe('oi')
    expect(insertedPiece('oi', 'oi!')).toBe('!')
    expect(insertedPiece('aa', 'aaa')).toBe('a')
    expect(insertedPiece('oi', 'o')).toBe('')
  })

  it('passou do limite de uma vez: vira arquivo, só com o que foi colado', () => {
    expect(longPaste('veja: ', `veja: ${long}`, 0)).toBe(long)
  })

  it('cabe, foi digitado aos poucos, sem vaga ou sem permissão: cola normal', () => {
    expect(longPaste('', 'a'.repeat(4000), 0)).toBeNull()
    expect(longPaste('a'.repeat(4000), long, 0)).toBeNull()
    expect(longPaste('', long, 10)).toBeNull()
    expect(longPaste('', long, null)).toBeNull()
  })
})

describe('contador de letras', () => {
  it('só aparece perto do limite e avisa quando passou', () => {
    expect(charCounter('oi')).toBeNull()
    expect(charCounter('a'.repeat(3900))).toEqual({ label: '3900/4000', over: false })
    expect(charCounter(long)).toEqual({ label: '4001/4000', over: true })
  })
})
