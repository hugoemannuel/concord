import type { EmoteCategory, EmoteItem } from '../../chat/lib/emotes'
import type { EmojiSection, PickerEmoji } from './customEmojiSections'

/** Emojis por linha do seletor. */
export const EMOJIS_PER_ROW = 6

/**
 * Uma linha da lista do seletor. Em linhas, a FlatList só monta (e só baixa) o que está perto da tela: um servidor
 * pode ter 250 emojis.
 */
export type EmojiPickerRow =
  | { key: string; kind: 'notice'; text: string }
  | { key: string; kind: 'header'; text: string }
  | { key: string; kind: 'custom'; emojis: PickerEmoji[] }
  | { key: string; kind: 'base'; emojis: EmoteItem[] }

function inRows<T>(items: T[]): T[][] {
  const rows: T[][] = []
  for (let i = 0; i < items.length; i += EMOJIS_PER_ROW) rows.push(items.slice(i, i + EMOJIS_PER_ROW))
  return rows
}

interface RowsInput {
  notice?: string
  sections: EmojiSection[]
  categories: EmoteCategory[]
}

export function emojiPickerRows({ notice, sections, categories }: RowsInput): EmojiPickerRow[] {
  return [
    ...(notice ? [{ key: 'notice', kind: 'notice' as const, text: notice }] : []),
    ...sections.flatMap((s): EmojiPickerRow[] => [
      { key: `server:${s.serverId}`, kind: 'header', text: s.serverName },
      ...inRows(s.emojis).map((emojis, i) => ({ key: `server:${s.serverId}:${i}`, kind: 'custom' as const, emojis }))
    ]),
    ...categories.flatMap((c): EmojiPickerRow[] => [
      { key: `base:${c.id}`, kind: 'header', text: c.name },
      ...inRows(c.items).map((emojis, i) => ({ key: `base:${c.id}:${i}`, kind: 'base' as const, emojis }))
    ])
  ]
}
