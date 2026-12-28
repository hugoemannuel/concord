import { replaceToken, tokenAt } from './composerToken'

const at = (text: string) => tokenAt(text, text.length)

describe('o que abre sugestões no campo', () => {
  it('@, # e : só no começo de uma palavra', () => {
    expect(at('oi @an')).toEqual({ kind: 'mention', query: 'an', start: 3 })
    expect(at('vai no #ger')).toEqual({ kind: 'channel', query: 'ger', start: 7 })
    expect(at('#')).toEqual({ kind: 'channel', query: '', start: 0 })
    expect(at('boa :fog')).toEqual({ kind: 'emoji', query: 'fog', start: 4 })
    expect(at('https://site#parte')).toBeNull()
    expect(at('12:30')).toBeNull()
  })

  it('carinha curta (":d", ":p") e texto comum não abrem nada', () => {
    expect(at('kkk :d')).toBeNull()
    expect(at('oi gente')).toBeNull()
  })

  it('escolher troca só o que foi digitado e deixa um espaço', () => {
    expect(replaceToken('vai no #ger agora', 7, 11, '#geral')).toEqual({ text: 'vai no #geral agora', caret: 14 })
    expect(replaceToken(':fog', 0, 4, '🔥')).toEqual({ text: '🔥 ', caret: 3 })
  })
})
