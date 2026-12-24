import type { FestaKind } from './agenda'

export interface FestaTexts {
  title: string
  message: string
  button: string
  hint: string
  hintTouch: string
}

/** Os textos da festa; `name` é o nome de exibição e `year` o ano que chega. */
export function festaTexts(kind: FestaKind, name: string, year: string): FestaTexts {
  const hints = {
    hint: 'Clique no céu para soltar fogos',
    hintTouch: 'Toque no céu para soltar fogos'
  }
  if (kind === 'natal') {
    return {
      ...hints,
      title: 'Feliz Natal',
      message: `${name}, que o seu Natal seja cheio de gente querida e boas conversas.`,
      button: 'Feliz Natal!'
    }
  }
  return {
    ...hints,
    title: 'Feliz Ano Novo',
    message: `${name}, obrigado por passar ${Number(year) - 1} com a gente. Que venha ${year}!`,
    button: 'Feliz Ano Novo!'
  }
}
