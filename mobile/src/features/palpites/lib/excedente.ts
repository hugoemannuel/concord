// Cópia do desktop (frontend/src/renderer/src/features/palpites/lib/excedente.ts): mantenha os dois iguais.
/**
 * O excesso do lado mais pesado: a mesma conta do backend
 * (internal/palpite/excess.go). Só existe no 1 contra 1 (duas pessoas com
 * pontos, uma de cada lado): quando os palpites travam, seja H o total do
 * lado com mais pontos e L o do outro; se H > L, quem está no lado pesado
 * aceita a diferença (o padrão) ou retira o que sobra, ficando com
 * floor(pontos × L ÷ H) e recebendo o resto de volta. O lado leve não muda.
 * Com mais gente não há regra nenhuma. O prêmio é o de sempre (payout.go)
 * sobre o que ficou. Puro.
 */
import type { Palpite, PalpiteExcess, PalpiteOption, PoolStake } from '../api/palpites'

/** Sem escolha até os palpites fecharem, a pessoa aceitou a diferença. */
export const DEFAULT_EXCESS: PalpiteExcess = 'keep'

export interface Totals {
  a: number
  b: number
}

/** A opção com mais pontos e os totais dela e do outro lado; null com os lados iguais. */
export function heavierSide(
  a: number,
  b: number
): { side: PalpiteOption | null; heavy: number; light: number } {
  if (a > b) return { side: 'a', heavy: a, light: b }
  if (b > a) return { side: 'b', heavy: b, light: a }
  return { side: null, heavy: a, light: b }
}

/** Quanto de uma aposta do lado pesado fica no palpite. */
export function keptAt(
  points: number,
  excess: PalpiteExcess,
  heavy: number,
  light: number
): number {
  if (excess === 'keep' || heavy <= light) return points
  return Math.floor((points * light) / heavy)
}

export function totalsOf(stakes: readonly PoolStake[]): Totals {
  const t = { a: 0, b: 0 }
  for (const x of stakes) t[x.option] += x.points
  return t
}

/** 1 contra 1: duas pessoas com pontos, uma de cada lado. Só nele o excesso existe. */
export function isDuel(stakes: readonly PoolStake[]): boolean {
  const live = stakes.filter((x) => x.points > 0)
  return live.length === 2 && live[0].option !== live[1].option
}

/** As apostas como ficariam numa trava agora (mesma ordem). Fora do 1 contra 1, como estão. */
export function trim(stakes: readonly PoolStake[]): PoolStake[] {
  if (!isDuel(stakes)) return [...stakes]
  const t = totalsOf(stakes)
  const { side, heavy, light } = heavierSide(t.a, t.b)
  return stakes.map((x) =>
    x.option === side ? { ...x, points: keptAt(x.points, x.excess, heavy, light) } : x
  )
}

export const projectedTotals = (stakes: readonly PoolStake[]): Totals => totalsOf(trim(stakes))

/**
 * As apostas do palpite. Servidor sem elas (antes do excedente): uma por
 * lado, mantendo tudo (a projeção fica igual aos totais).
 */
export function poolOf(p: Palpite): PoolStake[] {
  if (p.stakes) return p.stakes
  const sides: PoolStake[] = [
    { option: 'a', points: p.total_a, excess: 'keep' },
    { option: 'b', points: p.total_b, excess: 'keep' }
  ]
  return sides.filter((x) => x.points > 0)
}

/** A parte (%) de cada lado no bolo; somam 100 (ou 0 sem pontos). */
export function shares(t: Totals): Totals {
  const total = t.a + t.b
  if (total <= 0) return { a: 0, b: 0 }
  const a = Math.round((t.a * 100) / total)
  return { a, b: 100 - a }
}

/** Tira a aposta da pessoa (uma igual a ela) das apostas sem dono. */
function withoutMine(stakes: readonly PoolStake[], mine: PoolStake): PoolStake[] {
  const same = stakes.findIndex(
    (x) => x.option === mine.option && x.points === mine.points && x.excess === mine.excess
  )
  if (same >= 0) return stakes.filter((_, i) => i !== same)
  // Servidor sem as apostas: a dela está dentro do total do lado.
  return stakes.map((x) =>
    x.option === mine.option ? { ...x, points: Math.max(0, x.points - mine.points) } : x
  )
}

/** O que acontece com a pessoa. Números líquidos, sobre o que ela pôs. */
export interface Outlook {
  /** O que ela pôs (com o que vai pôr agora). */
  staked: number
  /** O que fica no palpite. */
  kept: number
  /** O que volta (ou voltou) para ela na trava. */
  returned: number
  /** Ganho líquido se der a opção dela. */
  gain: number
  /** Perda se não der (o que ficou no palpite). */
  loss: number
  /** 1 contra 1 com o lado dela mais pesado: ela escolhe aceitar ou retirar o excedente. */
  unbalanced: boolean
  /** Ninguém do outro lado. */
  otherEmpty: boolean
}

/** Prêmio de sempre: bolo × (o que ficou ÷ o que ficou no lado), para baixo. */
function gainOf(after: Totals, option: PalpiteOption, kept: number): number {
  if (kept <= 0) return 0
  return Math.floor(((after.a + after.b) * kept) / after[option]) - kept
}

/** Aberto: se travasse agora, pondo mais `extra` com a escolha `excess`. */
function openOutlook(
  p: Palpite,
  option: PalpiteOption,
  extra: number,
  excess: PalpiteExcess
): Outlook {
  const my = p.my
  const others = my
    ? withoutMine(poolOf(p), {
        option: my.option,
        points: my.points,
        excess: my.excess ?? DEFAULT_EXCESS
      })
    : poolOf(p)
  const staked = (my?.points ?? 0) + Math.max(0, Math.floor(extra))
  const all = staked > 0 ? [...others, { option, points: staked, excess }] : others
  const after = trim(all)
  const kept = staked > 0 ? after[after.length - 1].points : 0
  const raw = totalsOf(all)
  return {
    staked,
    kept,
    returned: staked - kept,
    gain: gainOf(totalsOf(after), option, kept),
    loss: kept,
    unbalanced: staked > 0 && isDuel(all) && heavierSide(raw.a, raw.b).side === option,
    otherEmpty: raw[option === 'a' ? 'b' : 'a'] === 0
  }
}

/** Depois da trava: o que o servidor diz que ficou e voltou; o ganho sobre os totais. */
function lockedOutlook(p: Palpite, option: PalpiteOption): Outlook {
  const kept = p.my?.points ?? 0
  const returned = p.my?.returned ?? 0
  const after = { a: p.total_a, b: p.total_b }
  return {
    staked: p.my?.staked ?? kept + returned,
    kept,
    returned,
    gain: gainOf(after, option, kept),
    loss: kept,
    unbalanced: false,
    otherEmpty: after[option === 'a' ? 'b' : 'a'] === 0
  }
}

/**
 * O que acontece com a pessoa na opção `option`: aberto, se travasse agora
 * pondo mais `extra` com a escolha `excess`; depois da trava, o que houve.
 */
export function myOutlook(
  p: Palpite,
  option: PalpiteOption,
  extra: number,
  excess: PalpiteExcess
): Outlook {
  return p.status === 'open' ? openOutlook(p, option, extra, excess) : lockedOutlook(p, option)
}

/** Os totais que o painel mostra: aberto, os de uma trava agora; depois, os totais. */
export function shownTotals(p: Palpite): Totals {
  if (p.status !== 'open') return { a: p.total_a, b: p.total_b }
  return projectedTotals(poolOf(p))
}
