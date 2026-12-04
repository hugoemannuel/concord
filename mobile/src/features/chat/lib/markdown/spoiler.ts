// Cópia do desktop (frontend/src/renderer/src/features/chat/lib/markdown): mantenha os dois iguais.
/** Teclas que revelam o spoiler focado (como um botão). */
export function isRevealKey(key: string): boolean {
  return key === 'Enter' || key === ' '
}
