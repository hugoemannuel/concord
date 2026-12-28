import { useEffect, useMemo } from 'react'
import { EMOTE_CATEGORIES, type EmoteItem } from '../../chat/lib/emotes'
import { useServersStore } from '../../servers/store/serversStore'
import type { PickerRailEntry } from '../components/PickerRail'
import { searchCategories } from '../lib/baseEmojis'
import type { PickerEmoji } from '../lib/customEmoji'
import type { PickerSection } from '../lib/pickerRows'
import { customIdOf, customKey, externalNotice, frequentItems, serverSections } from '../lib/pickerSections'
import { useBasePackStore } from '../store/basePackStore'
import { useCustomEmojisStore } from '../store/customEmojisStore'
import { rankedRecent, useRecentExpressions } from '../store/recentExpressions'

/** Um emoji do seletor: o personalizado de um servidor ou o comum. `key`: o nome dele nos usados com frequência. */
export type EmojiChoice = { key: string; custom: PickerEmoji } | { key: string; unicode: EmoteItem }

export interface EmojiPickerInput {
  search: string
  serverId?: string | null
  /** USE_EXTERNAL_EMOJIS no canal (o backend troca ou recusa o emoji de fora sem ela). */
  allowExternal?: boolean
  /** Com os emojis dos meus servidores (além dos comuns). */
  customs: boolean
}

const FREQUENT_LIMIT = 18
const FREQUENT = 'frequent'
const DEFAULT_KEYS = EMOTE_CATEGORIES[0].items.map((i) => i.emoji)
const NO_GROUPS: never[] = []

const ofCustom = (emoji: PickerEmoji): EmojiChoice => ({ key: customKey(emoji.id), custom: emoji })
const ofUnicode = (item: EmoteItem): EmojiChoice => ({ key: item.emoji, unicode: item })

/** Os emojis de cada fonte, carregados ao abrir. */
function useEmojiSources(customs: boolean) {
  const groups = useCustomEmojisStore((s) => (customs ? s.groups : NO_GROUPS))
  const categories = useBasePackStore((s) => s.categories)
  const recent = useRecentExpressions((s) => s.emoji)
  useEffect(() => {
    useRecentExpressions.getState().load()
    void useBasePackStore.getState().ensure()
    if (customs) void useCustomEmojisStore.getState().load()
  }, [customs])
  return { groups, categories, recent }
}

/** As seções do seletor de emoji: os usados com frequência, os meus servidores (o atual primeiro) e os comuns. */
export function useEmojiPicker({ search, serverId, allowExternal = true, customs }: EmojiPickerInput) {
  const { groups, categories, recent } = useEmojiSources(customs)
  const current = useServersStore((s) => (customs && serverId ? s.servers.find((sv) => sv.id === serverId) : undefined))
  const searching = search.trim() !== ''

  const servers = useMemo(() => serverSections({ groups, current, search, allowExternal }), [groups, current, search, allowExternal])

  const frequent = useMemo(() => {
    const usable = groups.filter((g) => allowExternal || g.server.id === serverId).flatMap((g) => g.items.map(ofCustom))
    const known = new Map([...usable, ...categories.flatMap((c) => c.items.map(ofUnicode))].map((c): [string, EmojiChoice] => [c.key, c]))
    // Apagado, ou de um servidor de que saí: some da lista.
    return frequentItems(rankedRecent(recent), (key) => (customs || customIdOf(key) === null ? known.get(key) : undefined), DEFAULT_KEYS, FREQUENT_LIMIT)
  }, [groups, categories, recent, allowExternal, serverId, customs])

  const base = useMemo(() => (searching ? searchCategories(categories, search) : categories.filter((c) => c.id !== EMOTE_CATEGORIES[0].id)), [categories, search, searching])

  const sections = useMemo(
    (): PickerSection<EmojiChoice>[] => [
      ...(searching ? [] : [{ id: FREQUENT, title: 'Usados com frequência', items: frequent }]),
      ...servers.map((s) => ({ id: s.server.id, title: s.server.name, items: s.items.map(ofCustom), empty: 'Este servidor ainda não tem emojis.' })),
      ...base.map((c) => ({ id: `base:${c.id}`, title: c.name, items: c.items.map(ofUnicode) }))
    ],
    [searching, frequent, servers, base]
  )

  const rail = useMemo(
    (): PickerRailEntry[] =>
      searching
        ? []
        : [
            { section: FREQUENT, label: 'Usados com frequência', icon: 'time-outline' },
            ...servers.map((s): PickerRailEntry => ({ section: s.server.id, label: s.server.name, server: s.server })),
            { section: `base:${base[0]?.id}`, label: 'Emojis padrão', icon: 'happy-outline' }
          ],
    [searching, servers, base]
  )

  return { sections, rail, notice: externalNotice(groups, serverId ?? undefined, allowExternal), count: groups.find((g) => g.server.id === serverId)?.items.length ?? 0 }
}
