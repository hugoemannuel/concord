// Qual festa mostrar e quando. As datas vêm do servidor (internal/festa), com
// a hora dele: o relógio errado do aparelho não adianta nem atrasa a virada.

export type FestaKind = 'natal' | 'ano_novo'

export interface Festa {
  id: string
  kind: FestaKind
  startsAt: number
  endsAt: number
  /** Já vista nesta conta, em qualquer aparelho. */
  seen: boolean
}

export interface FestaList {
  festas: Festa[]
  /** Hora do servidor menos a do aparelho, em ms. */
  offset: number
}

const KINDS: readonly string[] = ['natal', 'ano_novo'] satisfies FestaKind[]

/** A contagem regressiva da virada do ano, em ms. */
export const COUNTDOWN_MS = 10_000
/** Confere de novo pelo menos a cada minuto: o computador pode ter dormido. */
const MAX_WAIT_MS = 60_000

function parseFesta(raw: unknown): Festa | null {
  const f = raw as {
    id?: unknown
    kind?: unknown
    starts_at?: unknown
    ends_at?: unknown
    seen?: unknown
  } | null
  if (typeof f?.id !== 'string' || !KINDS.includes(f.kind as string)) return null
  const startsAt = Date.parse(String(f.starts_at))
  const endsAt = Date.parse(String(f.ends_at))
  if (Number.isNaN(startsAt) || Number.isNaN(endsAt)) return null
  return { id: f.id, kind: f.kind as FestaKind, startsAt, endsAt, seen: f.seen === true }
}

/** O GET /festas; `deviceNow` é a hora do aparelho quando a resposta chegou. Tipo que este app não conhece fica de fora. */
export function parseFestas(raw: unknown, deviceNow: number): FestaList {
  const res = raw as { now?: unknown; festas?: unknown } | null
  const server = Date.parse(String(res?.now))
  const list = Array.isArray(res?.festas) ? res.festas : []
  return {
    offset: Number.isNaN(server) ? 0 : server - deviceNow,
    festas: list.map(parseFesta).filter((f): f is Festa => f !== null)
  }
}

export type Next =
  /** Está na hora; `countdown`: segundos até a virada (0 = a festa já começou). */
  | { kind: 'now'; festa: Festa; countdown: number }
  /** Nada agora: olhar de novo em `ms`. */
  | { kind: 'wait'; ms: number }
  | null

/** A festa abre no começo dela; a do ano novo, 10 s antes, com a contagem. */
const opensAt = (f: Festa): number =>
  f.kind === 'ano_novo' ? f.startsAt - COUNTDOWN_MS : f.startsAt

/** O que fazer em `now` (hora do servidor); null = nenhuma festa por ver. */
export function nextFesta(festas: readonly Festa[], now: number): Next {
  const pending = festas
    .filter((f) => !f.seen && now < f.endsAt)
    .sort((a, b) => a.startsAt - b.startsAt)
  const festa = pending[0]
  if (!festa) return null
  if (now < opensAt(festa)) return { kind: 'wait', ms: Math.min(MAX_WAIT_MS, opensAt(festa) - now) }
  return { kind: 'now', festa, countdown: Math.max(0, (festa.startsAt - now) / 1000) }
}
