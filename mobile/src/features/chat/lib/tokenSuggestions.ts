import { normalizeSearch } from '../../soundboard/lib/soundboardRules'
import { messageToken, type PickerEmoji } from '../../emojis/lib/customEmoji'
import { customKey } from '../../emojis/lib/pickerSections'
import type { EmoteCategory } from './emotes'

/** O que "#" e ":" sugerem. `value` é o que vai para o texto. */
export type TokenSuggestion =
  | { kind: 'channel'; key: string; label: string; value: string }
  | { kind: 'emoji'; key: string; label: string; value: string; customId?: string }

const MAX = 8

/** Quem começa com o que foi digitado vem antes de quem só contém. */
function best<T>(items: T[], query: string, textOf: (item: T) => string): T[] {
  const q = normalizeSearch(query)
  const starts: T[] = []
  const contains: T[] = []
  for (const item of items) {
    const at = normalizeSearch(textOf(item)).indexOf(q)
    if (at === 0) starts.push(item)
    else if (at > 0) contains.push(item)
  }
  return [...starts, ...contains].slice(0, MAX)
}

/** Os canais de texto e fórum do servidor que combinam com "#texto". */
export function channelSuggestions(query: string, channels: { id: string; name: string; type: string }[]): TokenSuggestion[] {
  return best(
    channels.filter((c) => c.type !== 'voice'),
    query,
    (c) => c.name
  ).map((c) => ({ kind: 'channel', key: c.id, label: `#${c.name}`, value: `#${c.name}` }))
}

/** Os emojis que combinam com ":texto": primeiro os dos servidores, depois os comuns (pelo nome ou pelas palavras da busca). */
export function emojiSuggestions(query: string, customs: PickerEmoji[], categories: EmoteCategory[]): TokenSuggestion[] {
  const mine = best(customs, query, (e) => e.name).map((e): TokenSuggestion => ({ kind: 'emoji', key: customKey(e.id), label: `:${e.name}:`, value: messageToken(e), customId: e.id }))
  const common = new Map(categories.flatMap((c) => c.items).map((i) => [i.emoji, i]))
  const found = best([...common.values()], query, (i) => [i.label, ...i.keywords].join(' ')).map((i): TokenSuggestion => ({ kind: 'emoji', key: i.emoji, label: i.label, value: i.emoji }))
  return [...mine, ...found].slice(0, MAX)
}
