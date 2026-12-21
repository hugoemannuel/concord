// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/voiceCapacity.ts): mantenha os dois iguais.
// Lotação do canal de voz (sem React). O Maestro toca na call sem ser
// participante: quem está na lista é gente, e é só ela que conta.
// Aqui é só a cara da linha; quem barra a entrada é o servidor (ADR 0111).

/** O maior limite que o servidor aceita (0 = sem limite). */
export const MAX_USER_LIMIT = 99

export interface VoiceCapacity {
  /** "3/5" com limite; "3" sem limite; vazio no canal vazio e sem limite. */
  label: string
  /** Chegou ao limite. */
  full: boolean
}

export function voiceCapacity(people: number, limit: number | undefined): VoiceCapacity {
  if (!limit) return { label: people > 0 ? String(people) : '', full: false }
  return { label: `${people}/${limit}`, full: people >= limit }
}

/** Leitura da lotação em voz alta: "3 de 5 pessoas". */
export function capacityTitle(people: number, limit: number | undefined): string {
  const noun = (limit || people) === 1 ? 'pessoa' : 'pessoas'
  return limit ? `${people} de ${limit} ${noun}` : `${people} ${noun}`
}

/** O número digitado no formulário, sempre inteiro e de 0 a 99. */
export function parseUserLimit(raw: string): number {
  const n = Math.trunc(Number(raw))
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(n, MAX_USER_LIMIT)
}
