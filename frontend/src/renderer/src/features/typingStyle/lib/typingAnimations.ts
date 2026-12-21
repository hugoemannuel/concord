// Animações do "digitando" personalizado. O catálogo (os ids) é do servidor
// (backend/internal/typingstyle); aqui ficam os nomes, e os desenhos em
// components/TypingAnimation.tsx.

export const DEFAULT_TYPING_ANIMATION = 'pontinhos'

export const TYPING_ANIMATIONS = [
  { id: 'pontinhos', label: 'Pontinhos' },
  { id: 'onda', label: 'Onda' },
  { id: 'teclado', label: 'Teclado' },
  { id: 'lapis', label: 'Lápis' },
  { id: 'foguete', label: 'Foguete' },
  { id: 'cafe', label: 'Café' },
  { id: 'coracao', label: 'Coração' },
  { id: 'equalizador', label: 'Equalizador' },
  { id: 'estrelas', label: 'Estrelas' }
] as const

export type TypingAnimationId = (typeof TYPING_ANIMATIONS)[number]['id']

/** O id se este app tem o desenho; senão, os pontinhos. */
export function knownAnimation(id: string | undefined): TypingAnimationId {
  return TYPING_ANIMATIONS.find((a) => a.id === id)?.id ?? DEFAULT_TYPING_ANIMATION
}
