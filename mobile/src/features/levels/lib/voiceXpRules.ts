// Cópia do desktop (frontend/src/renderer/src/features/levels/lib/voiceXpRules.ts): mantenha os dois iguais.
// As regras do XP pessoal que o app explica à pessoa. Quem dá o XP é o backend
// (internal/level e internal/call/afk.go); voiceXpRules.test.ts confere os
// números com o Go. O XP por minuto é o XP_PER_MINUTE de levels.ts.

/** Minutos sem falar que param o XP até a pessoa falar de novo (call/afk.go). */
export const SILENCE_LIMIT_MINUTES = 10

export interface GroupBonus {
  /** A partir de quantas pessoas ganhando XP na call. */
  people: number
  /** Multiplicador em % (125 = 1,25x). */
  percent: number
}

/** Bônus por pessoas ganhando XP na mesma call (level/boost.go). */
export const GROUP_BONUSES: readonly GroupBonus[] = [
  { people: 3, percent: 125 },
  { people: 5, percent: 150 },
  { people: 7, percent: 175 },
  { people: 10, percent: 200 },
  { people: 13, percent: 250 },
  { people: 16, percent: 300 },
  { people: 20, percent: 400 }
]

/** "3 ou 4 pessoas", "7 a 9 pessoas", "20 ou mais pessoas". */
export function groupBonusPeople(index: number): string {
  const from = GROUP_BONUSES[index].people
  const next = GROUP_BONUSES[index + 1]
  if (!next) return `${from} ou mais pessoas`
  const to = next.people - 1
  return `${from} ${to === from + 1 ? 'ou' : 'a'} ${to} pessoas`
}

/** A próxima faixa acima do bônus de agora (null = já é a maior). */
export function nextGroupBonus(percent: number): GroupBonus | null {
  return GROUP_BONUSES.find((b) => b.percent > percent) ?? null
}

/** Quanto custa passar do nível `level` para o seguinte (level/curve.go). */
export function xpToNextLevel(level: number): number {
  return 5 * level ** 2 + 50 * level + 100
}

/** Tudo junto, em %: o bônus da call vezes o evento já com o bônus pessoal. */
export function multiplierPercent({
  group = 100,
  event = 100,
  personal = 0
}: {
  group?: number
  event?: number
  /** Pontos percentuais somados ao evento (badge de Natal). */
  personal?: number
}): number {
  return Math.floor((group * (event + personal)) / 100)
}
