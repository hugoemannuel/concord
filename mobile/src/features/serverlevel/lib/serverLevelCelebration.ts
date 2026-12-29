// Cópia da regra do desktop (frontend/src/renderer/src/features/serverlevel/lib/serverLevelCelebration.ts): mantenha
// as duas iguais. O que já foi visto fica em store/celebratedLevelPref.ts.

/**
 * Quem vê a animação de subida de nível do servidor, e quando:
 * - quem está com o app aberto NAQUELE servidor vê na hora;
 * - quem estava em outro lugar vê uma vez, ao abrir o servidor;
 * - nunca toca duas vezes para o mesmo nível.
 */
export interface CelebrationInput {
  level: number
  /** Nível anterior: vem no server:level:up; ao abrir o servidor não há. */
  previous?: number
  /** Último nível já celebrado neste servidor (undefined: nunca guardado). */
  seen: number | undefined
  /** Você está neste servidor com o app na frente. */
  viewing: boolean
}

export interface CelebrationDecision {
  /** Toca agora, contando de `from` até o nível. */
  play: boolean
  from: number
  /** Novo "último celebrado" a guardar (undefined: não mexe). */
  remember?: number
}

export function decideServerCelebration(input: CelebrationInput): CelebrationDecision {
  const { level, previous, seen, viewing } = input
  const none = { play: false, from: level }
  if (seen !== undefined && level <= seen) return none
  const from = seen ?? previous
  // Primeira vez que este app vê o nível deste servidor, sem saber de onde
  // veio: só marca o ponto de partida (não festeja o nível que já existia).
  if (from === undefined) return { ...none, remember: level }
  // Fora do servidor: guarda o ponto de partida para festejar ao abrir.
  if (!viewing) return seen === undefined ? { ...none, remember: from } : none
  return { play: true, from, remember: level }
}
