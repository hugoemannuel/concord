import { afterSendFailure, restoreFailedText } from './composerDraft'

describe('texto de um envio que falhou', () => {
  it('campo ainda vazio (ou só com espaço): volta na hora', () => {
    expect(afterSendFailure('oi gente', '')).toBe('restore')
    expect(afterSendFailure('oi gente', '  ')).toBe('restore')
  })

  it('a pessoa já digitou outra coisa: fica o novo e o aviso oferece restaurar', () => {
    expect(afterSendFailure('oi gente', 'e aí')).toBe('offer')
  })

  it('só anexo: nada a devolver', () => {
    expect(afterSendFailure('   ', 'e aí')).toBe('nothing')
  })

  it('restaurar põe o que falhou antes do que foi digitado, sem duplicar espaço', () => {
    expect(restoreFailedText('oi gente ', '  e aí')).toBe('oi gente e aí')
    expect(restoreFailedText('oi gente', '')).toBe('oi gente')
    expect(restoreFailedText('', 'e aí')).toBe('e aí')
  })
})
