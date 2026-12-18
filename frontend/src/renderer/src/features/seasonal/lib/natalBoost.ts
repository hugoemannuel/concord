// O bônus de XP do badge de Natal: quem chegou ao último nível dos presentes
// ganha um multiplicador a mais no dia 25/12, somado ao evento de XP. Quem
// concede é o servidor (internal/natal); aqui é só o que a faixa mostra. Puro.

/** Brasília é UTC-3 o ano todo (não tem horário de verão desde 2019). */
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000

/** É 25 de dezembro no horário de Brasília? */
export function isChristmasDay(now: number): boolean {
  const local = new Date(now - BRASILIA_OFFSET_MS)
  return local.getUTCMonth() === 11 && local.getUTCDate() === 25
}

/** O que interessa do GET /api/natal/presentes. */
export interface BoostStatus {
  boost: { percent: number; earned: boolean }
}

/** Quantos pontos percentuais somar ao evento de XP agora (0 = sem bônus). */
export function natalBoostPercent(status: BoostStatus | null, now: number): number {
  return status?.boost.earned && isChristmasDay(now) ? status.boost.percent : 0
}
