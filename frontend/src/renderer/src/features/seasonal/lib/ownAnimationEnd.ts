/** O que interessa de um evento `animationend` (o do React ou o do DOM). */
export interface AnimationEndLike {
  target: unknown
  currentTarget: unknown
  pseudoElement: string
}

/**
 * A animação que terminou é a do próprio elemento, não a de um filho (o evento
 * borbulha) nem a de um pseudo-elemento dele (que chega com o mesmo `target`).
 */
export function isOwnAnimationEnd(e: AnimationEndLike): boolean {
  return e.target === e.currentTarget && e.pseudoElement === ''
}
