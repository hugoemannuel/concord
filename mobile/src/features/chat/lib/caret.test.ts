import { caretAfterTyping, caretAt, insertAt } from './caret'

describe('cursor do campo', () => {
  it('põe no cursor, não no fim', () => {
    expect(insertAt('oi gente', caretAt(2), '👍')).toEqual({ text: 'oi👍 gente', caret: 4 })
  })

  it('com texto selecionado, entra no lugar dele', () => {
    expect(insertAt('oi gente', { start: 3, end: 8 }, '👍')).toEqual({ text: 'oi 👍', caret: 5 })
  })

  it('posição fora do texto (o texto encolheu) cai no fim', () => {
    expect(insertAt('oi', caretAt(9), '!')).toEqual({ text: 'oi!', caret: 3 })
  })

  it('depois de digitar ou apagar, o cursor acompanha', () => {
    expect(caretAfterTyping('', 'oi', caretAt(0))).toEqual(caretAt(2))
    expect(caretAfterTyping('oi gente', 'oii gente', caretAt(2))).toEqual(caretAt(3))
    expect(caretAfterTyping('oi', '', caretAt(2))).toEqual(caretAt(0))
  })
})
