import { describe, expect, it, vi } from 'vitest'
import { setupSpellChecker, spellCheckerLanguages } from './spellChecker'

const available = ['de', 'en-US', 'es-ES', 'pt-BR']

describe('spellCheckerLanguages', () => {
  it('português do Brasil e inglês, mantendo o do sistema, sem repetir', () => {
    expect(spellCheckerLanguages(available, ['es-ES', 'en-US'])).toEqual(['pt-BR', 'en-US', 'es-ES'])
  })

  it('deixa de fora o que o corretor não tem (o Electron lançaria)', () => {
    expect(spellCheckerLanguages(['en-US'], ['xx'])).toEqual(['en-US'])
  })
})

describe('setupSpellChecker', () => {
  const session = (): {
    availableSpellCheckerLanguages: string[]
    getSpellCheckerLanguages: () => string[]
    setSpellCheckerLanguages: ReturnType<typeof vi.fn>
  } => ({
    availableSpellCheckerLanguages: available,
    getSpellCheckerLanguages: () => ['de'],
    setSpellCheckerLanguages: vi.fn()
  })

  it('no Windows e no Linux define os idiomas', () => {
    const ses = session()
    setupSpellChecker(ses, 'win32')
    expect(ses.setSpellCheckerLanguages).toHaveBeenCalledWith(['pt-BR', 'en-US', 'de'])
  })

  it('no macOS não chama: o sistema decide', () => {
    const ses = session()
    setupSpellChecker(ses, 'darwin')
    expect(ses.setSpellCheckerLanguages).not.toHaveBeenCalled()
  })

  it('nenhum idioma disponível (corretor do sistema sem lista): não mexe', () => {
    const ses = { ...session(), availableSpellCheckerLanguages: [] }
    setupSpellChecker(ses, 'linux')
    expect(ses.setSpellCheckerLanguages).not.toHaveBeenCalled()
  })
})
