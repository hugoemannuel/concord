// Animações do "digitando" personalizado, com os mesmos ids do servidor (backend/internal/typingstyle) e os nomes
// do desktop. Aqui o desenho é simples: pontinhos que se mexem ou um ícone que pulsa.

export const TYPING_ANIMATIONS = [
  { id: 'pontinhos', label: 'Pontinhos', icon: null },
  { id: 'onda', label: 'Onda', icon: null },
  { id: 'teclado', label: 'Teclado', icon: 'keypad' },
  { id: 'lapis', label: 'Lápis', icon: 'pencil' },
  { id: 'foguete', label: 'Foguete', icon: 'rocket' },
  { id: 'cafe', label: 'Café', icon: 'cafe' },
  { id: 'coracao', label: 'Coração', icon: 'heart' },
  { id: 'equalizador', label: 'Equalizador', icon: 'stats-chart' },
  { id: 'estrelas', label: 'Estrelas', icon: 'sparkles' }
] as const

export type TypingAnimation = (typeof TYPING_ANIMATIONS)[number]

/** A animação pelo id; a que este app não conhece vira os pontinhos. */
export function typingAnimation(id: string | undefined): TypingAnimation {
  return TYPING_ANIMATIONS.find((a) => a.id === id) ?? TYPING_ANIMATIONS[0]
}
