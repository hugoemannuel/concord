// Adaptado do desktop (frontend/src/renderer/src/features/chat/lib/messageSearch.ts): mesmas sugestões e textos,
// em funções menores (limite de complexidade). Mudou lá, mude aqui.
import { foldSearchText, HAS_OPTIONS, splitFilter, splitSearchTokens, todayISO, type SearchFilterKey, type SearchToken } from './messageSearch'

// ---------------------------------------------------------------------------
// Sugestões da barra

export interface FilterOption {
  key: SearchFilterKey
  /** O que entra na barra ao escolher (ex.: "from:"). */
  insert: string
  title: string
  hint: string
  /** Só em servidor (in: e pinned:). */
  serverOnly?: boolean
  /** Fica em "Mais filtros". */
  more?: boolean
}

export const FILTER_OPTIONS: FilterOption[] = [
  { key: 'from', insert: 'from:', title: 'De um usuário específico', hint: 'from: usuário' },
  {
    key: 'in',
    insert: 'in:',
    title: 'Enviada em um canal específico',
    hint: 'in: canal',
    serverOnly: true
  },
  {
    key: 'has',
    insert: 'has:',
    title: 'Inclui um tipo de conteúdo',
    hint: 'has: link, imagem, vídeo, áudio, arquivo ou enquete'
  },
  { key: 'mentions', insert: 'mentions:', title: 'Menciona um usuário', hint: 'mentions: usuário' },
  {
    key: 'before',
    insert: 'before:',
    title: 'Antes de uma data',
    hint: 'before: AAAA-MM-DD',
    more: true
  },
  {
    key: 'after',
    insert: 'after:',
    title: 'Depois de uma data',
    hint: 'after: AAAA-MM-DD',
    more: true
  },
  {
    key: 'during',
    insert: 'during:',
    title: 'Em uma data',
    hint: 'during: AAAA-MM-DD',
    more: true
  },
  {
    key: 'authorType',
    insert: 'authorType:',
    title: 'Tipo de autor',
    hint: 'authorType: user ou bot',
    more: true
  },
  {
    key: 'pinned',
    insert: 'pinned:',
    title: 'Mensagens fixadas',
    hint: 'pinned: sim ou não',
    serverOnly: true,
    more: true
  }
]

/** Os filtros que valem aqui (numa DM, sem in: e pinned:). */
export function filterOptionsFor(isServer: boolean): FilterOption[] {
  return FILTER_OPTIONS.filter((f) => isServer || !f.serverOnly)
}

/**
 * O token em que o cursor está (o que a pessoa está digitando agora). Com o
 * cursor logo depois de um espaço, é um token vazio naquele ponto.
 */
export function tokenAtCaret(raw: string, caret: number): SearchToken {
  for (const tok of splitSearchTokens(raw)) {
    if (caret >= tok.start && caret <= tok.end) return tok
  }
  return { text: '', start: caret, end: caret }
}

export interface SearchUser {
  id: string
  username: string
  displayName: string
  nickname?: string | null
  avatarUrl?: string | null
}

export interface SearchChannel {
  id: string
  name: string
}

export type Suggestion =
  | { kind: 'filter'; option: FilterOption }
  | { kind: 'user'; key: 'from' | 'mentions'; user: SearchUser }
  | { kind: 'channel'; channel: SearchChannel }
  | { kind: 'value'; key: SearchFilterKey; value: string; label: string }

export interface SuggestionContext {
  isServer: boolean
  users: SearchUser[]
  channels: SearchChannel[]
  /** Mostra os filtros de "Mais filtros". */
  showMore?: boolean
  now?: Date
  max?: number
}

type Suggester = (filter: { key: SearchFilterKey; value: string }, value: string, ctx: SuggestionContext, max: number) => Suggestion[]

const byName = (value: string) => (u: SearchUser) => [u.username, u.displayName, u.nickname ?? ''].some((n) => foldSearchText(n).includes(value))

const userSuggestions: Suggester = (filter, value, ctx, max) => {
  const key = filter.key as 'from' | 'mentions'
  // Quem começa com o que foi digitado vem antes.
  const starts = (u: SearchUser): number => (foldSearchText(u.username).startsWith(value) ? 0 : 1)
  return ctx.users
    .filter(byName(value))
    .sort((a, b) => starts(a) - starts(b) || a.username.localeCompare(b.username))
    .slice(0, max)
    .map((user) => ({ kind: 'user', key, user }))
}

const channelSuggestions: Suggester = (_filter, value, ctx, max) =>
  ctx.isServer ? ctx.channels.filter((c) => foldSearchText(c.name).includes(value)).slice(0, max).map((channel) => ({ kind: 'channel', channel })) : []

const hasSuggestions: Suggester = (_filter, value) =>
  HAS_OPTIONS.filter((o) => foldSearchText(o.value).startsWith(value)).map((o) => ({ kind: 'value', key: 'has', value: o.value, label: o.label }))

const dateSuggestions: Suggester = (filter, _value, ctx) => {
  const today = todayISO(ctx.now)
  return today.startsWith(filter.value) || !filter.value ? [{ kind: 'value', key: filter.key, value: today, label: `Hoje (${today})` }] : []
}

const AUTHOR_TYPES: Suggestion[] = [
  { kind: 'value', key: 'authorType', value: 'user', label: 'Pessoas' },
  { kind: 'value', key: 'authorType', value: 'bot', label: 'Bots' }
]
const PINNED: Suggestion[] = [
  { kind: 'value', key: 'pinned', value: 'sim', label: 'Só as fixadas' },
  { kind: 'value', key: 'pinned', value: 'não', label: 'Só as não fixadas' }
]
const startingWith = (list: Suggestion[]): Suggester => (_filter, value) => list.filter((o) => o.kind === 'value' && foldSearchText(o.value).startsWith(value))

const SUGGESTERS: Record<SearchFilterKey, Suggester> = {
  from: userSuggestions,
  mentions: userSuggestions,
  in: channelSuggestions,
  has: hasSuggestions,
  before: dateSuggestions,
  after: dateSuggestions,
  during: dateSuggestions,
  authorType: startingWith(AUTHOR_TYPES),
  pinned: startingWith(PINNED)
}

/**
 * O que oferecer no menu para o token sob o cursor: a lista de filtros
 * (token sem chave), ou os valores do filtro que está sendo digitado
 * (pessoas, canais, tipos, datas).
 */
export function searchSuggestions(token: SearchToken, ctx: SuggestionContext): Suggestion[] {
  const filter = splitFilter(token.text)
  if (!filter) {
    const typed = token.text.toLowerCase()
    return filterOptionsFor(ctx.isServer)
      .filter((o) => (typed ? o.insert.toLowerCase().startsWith(typed) : !o.more || ctx.showMore))
      .map((option) => ({ kind: 'filter', option }))
  }
  return SUGGESTERS[filter.key](filter, foldSearchText(filter.value.replace(/^[@#]/, '')), ctx, ctx.max ?? 8)
}

/** Valor com espaço entra entre aspas (in:"sala de jogos"). */
function quoteValue(value: string): string {
  return /\s/.test(value) ? `"${value}"` : value
}

/** O texto que a sugestão põe no lugar do token. */
export function suggestionText(s: Suggestion): string {
  switch (s.kind) {
    case 'filter':
      return s.option.insert
    case 'user':
      return `${s.key}:${s.user.username}`
    case 'channel':
      return `in:${quoteValue(s.channel.name)}`
    case 'value':
      return `${s.key}:${quoteValue(s.value)}`
  }
}

/**
 * Troca o token pela sugestão. Um filtro só com a chave ("from:") fica colado
 * para a pessoa digitar o valor; um completo ganha um espaço depois.
 */
export function applySuggestion(
  raw: string,
  token: SearchToken,
  s: Suggestion
): { text: string; caret: number } {
  const insert = suggestionText(s)
  const complete = s.kind !== 'filter'
  const after = raw.slice(token.end)
  const glue = complete && !after.startsWith(' ') ? ' ' : ''
  const text = raw.slice(0, token.start) + insert + glue + after
  const caret = token.start + insert.length + (complete ? 1 : 0)
  return { text, caret }
}
