// Adaptado do desktop (frontend/src/renderer/src/features/emojis/lib/pickerSections.ts): mudou lá, mude aqui.
import { normalizeSearch } from '../../soundboard/lib/soundboardRules'

// As seções do seletor de emojis e figurinhas: um servidor por seção, o atual primeiro, e quem pode usar o quê
// (docs/adr/0054-emojis-de-outros-servidores.md).

/** Por que os itens de outros servidores não aparecem. */
export const EXTERNAL_REASON = 'Você não tem permissão para usar itens de outros servidores aqui.'

export interface PickerServer {
  id: string
  name: string
  icon_url?: string | null
}

/** Um emoji ou figurinha de servidor. */
export interface ExpressionItem {
  id: string
  name: string
  /** Vazio na figurinha de um pacote do app. */
  server_id: string
  uploader_id?: string
}

/** Os itens de um servidor de que a pessoa é membro. */
export interface ItemGroup<T extends ExpressionItem> {
  server: PickerServer
  items: T[]
}

interface SectionsInput<T extends ExpressionItem> {
  groups: ItemGroup<T>[]
  /** O servidor do canal aberto; na DM não há. */
  current?: PickerServer
  search: string
  /** USE_EXTERNAL_EMOJIS (ou a das figurinhas) no canal; sem ela, só os itens do servidor atual. */
  allowExternal: boolean
}

/**
 * Uma seção por servidor com itens, o atual primeiro. Sem busca, o servidor atual aparece mesmo vazio (é dali que se
 * adiciona); com busca, só o que achou algo.
 */
export function serverSections<T extends ExpressionItem>({ groups, current, search, allowExternal }: SectionsInput<T>): ItemGroup<T>[] {
  const query = normalizeSearch(search.trim().replace(/:/g, ''))
  const mine = groups.find((g) => g.server.id === current?.id) ?? (current ? { server: current, items: [] } : undefined)
  const others = allowExternal ? groups.filter((g) => g.server.id !== current?.id) : []
  return [...(mine ? [mine] : []), ...others]
    .map((g) => (query ? { ...g, items: g.items.filter((item) => normalizeSearch(item.name).includes(query)) } : g))
    .filter((g) => g.items.length > 0 || (!query && g === mine))
}

/** Sem a permissão e com algo de fora escondido, o seletor avisa uma vez, em cima. */
export function externalNotice<T extends ExpressionItem>(groups: ItemGroup<T>[], currentId: string | undefined, allowExternal: boolean): string | undefined {
  if (allowExternal) return undefined
  return groups.some((g) => g.server.id !== currentId && g.items.length > 0) ? EXTERNAL_REASON : undefined
}

/**
 * Os "Usados com frequência": o ranking, sem o que não existe mais (emoji apagado, servidor de que saiu), completado
 * com os padrões até o limite.
 */
export function frequentItems<T>(ranked: string[], lookup: (key: string) => T | undefined, defaults: string[], limit: number): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const key of [...ranked, ...defaults]) {
    if (out.length >= limit) break
    const item = seen.has(key) ? undefined : lookup(key)
    seen.add(key)
    if (item !== undefined) out.push(item)
  }
  return out
}

const CUSTOM_PREFIX = 'custom:'

/** A chave do emoji personalizado nos usados com frequência. */
export const customKey = (id: string): string => `${CUSTOM_PREFIX}${id}`

/** O id do emoji personalizado, ou null se a chave é de um emoji comum. */
export const customIdOf = (key: string): string | null => (key.startsWith(CUSTOM_PREFIX) ? key.slice(CUSTOM_PREFIX.length) : null)
