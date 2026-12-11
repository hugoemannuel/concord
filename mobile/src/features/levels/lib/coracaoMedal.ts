// Cópia adaptada de frontend/.../features/levels/lib/coracaoMedal.ts (ADR 0021).

/** Posições do Coração da Salinha: o top 10 da campanha de apoio. */
const MAX_PLACE = 10

/** O número da medalha no canto da badge: só no Coração da Salinha, com a posição entre 1 e 10. */
export function medalNumber(category: string, value: number | undefined): number | null {
  if (category !== 'coracao' || value === undefined) return null
  return Number.isInteger(value) && value >= 1 && value <= MAX_PLACE ? value : null
}
