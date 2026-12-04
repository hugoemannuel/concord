// Adaptado do desktop (frontend/src/renderer/src/features/chat/lib/messageSearch.ts): mesma gramática e textos,
// dividido em três arquivos e em funções menores (limite de complexidade). Mudou lá, mude aqui.
// Busca de mensagens (DMs e servidor), no jeito do Discord: texto livre mais
// filtros "chave:valor". A mesma gramática existe no backend
// (internal/message/search.go): lá ela vale para o q= cru; aqui ela monta a
// barra (sugestões, autocomplete), valida antes de enviar, vira os
// parâmetros da URL e destaca o termo nos resultados.

export type SearchFilterKey =
  'from' | 'in' | 'has' | 'mentions' | 'before' | 'after' | 'during' | 'authorType' | 'pinned'

export type HasKind = 'link' | 'image' | 'video' | 'audio' | 'file' | 'poll'

export type SearchSort = 'newest' | 'oldest' | 'relevance'

export interface ParsedSearch {
  terms: string[]
  from: string[]
  in: string[]
  has: string[]
  mentions: string[]
  before?: string
  after?: string
  during?: string
  authorType?: string
  pinned?: string
}

/** Chave digitada (minúscula) -> chave canônica. */
const KEYS: Record<string, SearchFilterKey> = {
  from: 'from',
  in: 'in',
  has: 'has',
  mentions: 'mentions',
  before: 'before',
  after: 'after',
  during: 'during',
  authortype: 'authorType',
  author_type: 'authorType',
  pinned: 'pinned'
}

export function filterKeyOf(raw: string): SearchFilterKey | null {
  return KEYS[raw.toLowerCase()] ?? null
}

/** Pedaço do texto: [start, end) no original. */
export interface SearchToken {
  text: string
  start: number
  end: number
}

/**
 * Quebra o texto em palavras, respeitando aspas: "bom dia" é um termo só e
 * in:"sala de jogos" é um filtro só. Aspas sem par vão até o fim.
 */
export function splitSearchTokens(raw: string): SearchToken[] {
  const tokens: SearchToken[] = []
  let start = -1
  let inQuote = false
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '"') {
      inQuote = !inQuote
      if (start < 0) start = i
    } else if (/\s/.test(ch) && !inQuote) {
      if (start >= 0) {
        tokens.push({ text: raw.slice(start, i), start, end: i })
        start = -1
      }
    } else if (start < 0) {
      start = i
    }
  }
  if (start >= 0) tokens.push({ text: raw.slice(start), start, end: raw.length })
  return tokens
}

const unquote = (s: string): string => s.replace(/"/g, '').trim()

/** Separa o token em chave de filtro e valor (null = texto livre). */
export function splitFilter(token: string): { key: SearchFilterKey; value: string } | null {
  const colon = token.indexOf(':')
  if (colon < 0) return null
  const rawKey = token.slice(0, colon)
  if (rawKey.includes('"')) return null
  const key = filterKeyOf(rawKey)
  if (!key) return null
  return { key, value: unquote(token.slice(colon + 1)) }
}

/**
 * Separa o texto da barra em termos e filtros. Chave desconhecida
 * ("https://", "obs:") é texto; filtro sem valor ("from:") é ignorado.
 */
export function parseSearchQuery(raw: string): ParsedSearch {
  const q: ParsedSearch = { terms: [], from: [], in: [], has: [], mentions: [] }
  for (const tok of splitSearchTokens(raw)) {
    const filter = splitFilter(tok.text)
    if (!filter) {
      const term = unquote(tok.text)
      if (term) q.terms.push(term)
      continue
    }
    const { key, value } = filter
    if (!value) continue
    switch (key) {
      case 'from':
        q.from.push(value.replace(/^@/, ''))
        break
      case 'in':
        q.in.push(value.replace(/^#/, ''))
        break
      case 'has':
        q.has.push(value)
        break
      case 'mentions':
        q.mentions.push(value.replace(/^@/, ''))
        break
      default:
        q[key] = value
    }
  }
  return q
}

/** Sem texto e sem filtro: nada para buscar. */
export function isEmptySearch(q: ParsedSearch): boolean {
  return (
    q.terms.length === 0 &&
    q.from.length === 0 &&
    q.in.length === 0 &&
    q.has.length === 0 &&
    q.mentions.length === 0 &&
    !q.before &&
    !q.after &&
    !q.during &&
    !q.authorType &&
    !q.pinned
  )
}

/** Tira acento e maiúscula (o mesmo que o search_normalize do banco). */
export function foldSearchText(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

const HAS_ALIASES: Record<string, HasKind> = {
  link: 'link',
  links: 'link',
  embed: 'link',
  image: 'image',
  imagem: 'image',
  imagens: 'image',
  foto: 'image',
  video: 'video',
  videos: 'video',
  audio: 'audio',
  audios: 'audio',
  file: 'file',
  arquivo: 'file',
  arquivos: 'file',
  anexo: 'file',
  poll: 'poll',
  enquete: 'poll',
  enquetes: 'poll'
}

export function normalizeHas(value: string): HasKind | null {
  return HAS_ALIASES[foldSearchText(value)] ?? null
}

/** Valores do has: na ordem das sugestões (com o nome em português). */
export const HAS_OPTIONS: { value: string; label: string }[] = [
  { value: 'link', label: 'Link' },
  { value: 'imagem', label: 'Imagem' },
  { value: 'vídeo', label: 'Vídeo' },
  { value: 'áudio', label: 'Áudio' },
  { value: 'arquivo', label: 'Arquivo (qualquer anexo)' },
  { value: 'enquete', label: 'Enquete' }
]

export function normalizeAuthorType(value: string): 'user' | 'bot' | null {
  const v = foldSearchText(value)
  if (['user', 'usuario', 'pessoa', 'humano'].includes(v)) return 'user'
  if (['bot', 'bots'].includes(v)) return 'bot'
  return null
}

export function normalizePinned(value: string): boolean | null {
  const v = foldSearchText(value)
  if (['true', 'sim', 'yes', '1'].includes(v)) return true
  if (['false', 'nao', 'no', '0'].includes(v)) return false
  return null
}

/** Lê "AAAA-MM-DD" ou "DD/MM/AAAA" (null se não for uma data de verdade). */
export function parseSearchDate(value: string): { y: number; m: number; d: number } | null {
  let y: number, m: number, d: number
  let g = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value)
  if (g) {
    ;[y, m, d] = [Number(g[1]), Number(g[2]), Number(g[3])]
  } else {
    g = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
    if (!g) return null
    ;[d, m, y] = [Number(g[1]), Number(g[2]), Number(g[3])]
  }
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  if (y < 2000) return null
  return { y, m, d }
}

/** Data de hoje (no fuso da pessoa) em AAAA-MM-DD, para sugerir. */
export function todayISO(now: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const USERNAME = /^[A-Za-z0-9_]{1,32}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const usersError = (q: ParsedSearch): string | null => {
  const badFrom = q.from.find((v) => !USERNAME.test(v) && !UUID.test(v))
  if (badFrom !== undefined) return `Usuário inválido em from: "${badFrom}".`
  const badMention = q.mentions.find((v) => !USERNAME.test(v))
  return badMention !== undefined ? `Usuário inválido em mentions: "${badMention}".` : null
}

const hasError = (q: ParsedSearch): string | null => {
  const bad = q.has.find((v) => !normalizeHas(v))
  return bad !== undefined ? `has: aceita link, imagem, vídeo, áudio, arquivo ou enquete (não "${bad}").` : null
}

const datesError = (q: ParsedSearch): string | null => {
  const key = (['before', 'after', 'during'] as const).find((k) => q[k] && !parseSearchDate(q[k] as string))
  return key ? `Data inválida em ${key}: use AAAA-MM-DD ou DD/MM/AAAA.` : null
}

const optionsError = (q: ParsedSearch): string | null => {
  if (q.authorType && !normalizeAuthorType(q.authorType)) return 'authorType: aceita user ou bot.'
  if (q.pinned && normalizePinned(q.pinned) === null) return 'pinned: aceita sim ou não.'
  return q.terms.length > 10 ? 'Use no máximo 10 palavras na busca.' : null
}

/** O que está errado na busca, para mostrar antes de enviar (null = ok). */
export function searchError(q: ParsedSearch): string | null {
  return usersError(q) ?? hasError(q) ?? datesError(q) ?? optionsError(q)
}

/** Termo com espaço volta entre aspas (para o q= ser lido igual no backend). */
function quoteTerm(term: string): string {
  return /\s/.test(term) ? `"${term}"` : term
}

export interface SearchRequest {
  sort?: SearchSort
  offset?: number
  limit?: number
  /** Minutos a leste de UTC (-180 em Brasília): o dia das datas é o da pessoa. */
  tzOffset?: number
  /** Numa DM não existe in: nem pinned: (fixar é só em canal). */
  conversation?: boolean
}

const appendAll = (p: URLSearchParams, key: string, values: string[]): void => values.forEach((v) => p.append(key, v))

const setIf = (p: URLSearchParams, key: string, value: string | undefined): void => {
  if (value) p.set(key, value)
}

/** Os filtros (numa DM sem in: e pinned:). */
function appendFilters(p: URLSearchParams, q: ParsedSearch, conversation: boolean): void {
  appendAll(p, 'from', q.from)
  if (!conversation) appendAll(p, 'in', q.in)
  appendAll(p, 'has', q.has)
  appendAll(p, 'mentions', q.mentions)
  setIf(p, 'before', q.before)
  setIf(p, 'after', q.after)
  setIf(p, 'during', q.during)
  setIf(p, 'author_type', q.authorType)
  if (!conversation) setIf(p, 'pinned', q.pinned)
}

/** Ordem, página e o fuso (só quando há data). */
function appendPaging(p: URLSearchParams, q: ParsedSearch, req: SearchRequest): void {
  if (req.sort && req.sort !== 'newest') p.set('sort', req.sort)
  if (req.offset) p.set('offset', String(req.offset))
  if (req.limit) p.set('limit', String(req.limit))
  const hasDate = Boolean(q.before || q.after || q.during)
  if (req.tzOffset !== undefined && hasDate) p.set('tz_offset', String(req.tzOffset))
}

/** Os parâmetros da URL da busca: texto em q= e cada filtro no seu. */
export function searchParams(q: ParsedSearch, req: SearchRequest = {}): URLSearchParams {
  const p = new URLSearchParams()
  if (q.terms.length) p.set('q', q.terms.map(quoteTerm).join(' '))
  appendFilters(p, q, Boolean(req.conversation))
  appendPaging(p, q, req)
  return p
}
