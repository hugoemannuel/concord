/** Riot ID informado (nome#tag), regiões do LoL e textos de erro. Puro. */

export const DEFAULT_PLATFORM = 'br1'

const NAME = { min: 3, max: 16 }
const TAG = { min: 3, max: 5 }

export interface RiotId {
  name: string
  tag: string
  /** "nome#tag", como vai para o servidor. */
  id: string
}

const within = (s: string, r: { min: number; max: number }): boolean => {
  const n = [...s].length
  return n >= r.min && n <= r.max
}

/** "Mugis#BR1" → nome e tag; fora do formato (3–16 # 3–5), null. */
export function parseRiotId(raw: string): RiotId | null {
  const parts = raw.split('#')
  if (parts.length !== 2) return null
  const [name, tag] = parts.map((p) => p.trim())
  if (!within(name, NAME) || !within(tag, TAG)) return null
  return { name, tag, id: `${name}#${tag}` }
}

const PLATFORMS: Record<string, string> = {
  br1: 'Brasil (BR)',
  la1: 'América Latina Norte (LAN)',
  la2: 'América Latina Sul (LAS)',
  na1: 'América do Norte (NA)',
  euw1: 'Europa Oeste (EUW)',
  eun1: 'Europa Nórdica e Leste (EUNE)',
  tr1: 'Turquia (TR)',
  ru: 'Rússia (RU)',
  kr: 'Coreia (KR)',
  jp1: 'Japão (JP)',
  oc1: 'Oceania (OCE)'
}

/** Nome da região no seletor; código desconhecido aparece em maiúsculas. */
export function platformLabel(code: string): string {
  return PLATFORMS[code] ?? code.toUpperCase()
}

const ERRORS: Record<string, string> = {
  invalid_riot_id: 'Use o formato nome#tag, como Mugis#BR1.',
  riot_not_found: 'Não achamos esse Riot ID nessa região.',
  disabled: 'A integração com a Riot está desligada no momento.',
  rate_limited: 'A Riot pediu uma pausa. Tente de novo em instantes.'
}

export function errorMessage(code?: string): string {
  return (code && ERRORS[code]) || 'Não deu para salvar agora. Tente de novo em instantes.'
}
