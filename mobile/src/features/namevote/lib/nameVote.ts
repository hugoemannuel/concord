// Adaptado do desktop (frontend/.../features/namevote/lib/nameVote.ts).
import type { NameOption, NameVoteView, SuggestOutcome } from '../api/nameVote'

export type SortMode = 'top' | 'new'

export interface RankedOption extends NameOption {
  /** Posição no ranking de votos (1 = mais votado). */
  rank: number
  /** Parte dos votos, arredondada. */
  pct: number
}

const byVotesThenOldest = (a: NameOption, b: NameOption): number =>
  b.votes - a.votes || a.created_at.localeCompare(b.created_at)

/** Lista na ordem pedida; rank é sempre o do ranking de votos. */
export function sortOptions(options: NameOption[], total: number, mode: SortMode): RankedOption[] {
  const ranked = [...options].sort(byVotesThenOldest).map((o, i) => ({
    ...o,
    rank: i + 1,
    pct: total > 0 ? Math.round((o.votes / total) * 100) : 0
  }))
  if (mode === 'top') return ranked
  return ranked.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

const BRASILIA = 'America/Sao_Paulo'

/** "15 de dezembro" */
export function formatDeadlineLong(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: BRASILIA }).format(new Date(iso))
}

/** "15/12" */
export function formatDeadlineShort(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: BRASILIA }).format(new Date(iso))
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** "por @marina · 33 votos · 28%" */
export function optionMeta(o: NameOption, pct: number): string {
  return `por @${o.author_username} · ${plural(o.votes, 'voto', 'votos')} · ${pct}%`
}

/** "5 nomes · 78 votos" */
export function countLabel(view: Pick<NameVoteView, 'options' | 'total'>): string {
  return `${plural(view.options.length, 'nome', 'nomes')} · ${plural(view.total, 'voto', 'votos')}`
}

export function suggestMessage(outcome: SuggestOutcome, name: string): string {
  return outcome === 'added'
    ? `“${name}” entrou na lista. Agora é com a galera!`
    : `“${name}” já estava na lista: seu voto foi para ele.`
}

const ERRORS: Record<string, string> = {
  limit: 'Você já sugeriu 2 nomes.',
  invalid_name: 'Use de 2 a 24 letras, números, espaço, hífen ou apóstrofo.',
  closed: 'A votação já terminou.'
}

export function errorMessage(code: string | undefined): string {
  return (code && ERRORS[code]) || 'Não deu para enviar agora. Tente de novo.'
}

export const SUGGEST_HELP = 'Até 2 sugestões por pessoa. Nome repetido vira voto no que já está na lista.'
export const EMPTY_NAME = 'Digite um nome para sugerir.'
export const MAX_NAME = 24

/** O id desta votação nos anúncios vistos: a janela abre sozinha uma vez por votação (por aparelho). */
export const nameVoteSeenId = (endsAt: string): string => `votacao-nome:${endsAt}`
