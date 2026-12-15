// Idiomas do corretor ortográfico. O sublinhado vem do Chromium, ligado por
// padrão no Electron, só no idioma do sistema: aqui entram português do
// Brasil e inglês. No macOS quem decide é o sistema.

const WANTED = ['pt-BR', 'en-US']

/** Os do app mais os que já estavam, só os que o corretor conhece. */
export function spellCheckerLanguages(available: string[], current: string[]): string[] {
  return [...new Set([...WANTED, ...current])].filter((language) => available.includes(language))
}

/** O que se usa da session do Electron. */
export interface SpellCheckerSession {
  availableSpellCheckerLanguages: string[]
  getSpellCheckerLanguages: () => string[]
  setSpellCheckerLanguages: (languages: string[]) => void
}

export function setupSpellChecker(session: SpellCheckerSession, platform: NodeJS.Platform): void {
  if (platform === 'darwin') return
  const languages = spellCheckerLanguages(
    session.availableSpellCheckerLanguages,
    session.getSpellCheckerLanguages()
  )
  if (languages.length) session.setSpellCheckerLanguages(languages)
}
