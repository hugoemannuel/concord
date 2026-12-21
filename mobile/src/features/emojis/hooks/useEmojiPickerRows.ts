import { useEffect, useMemo } from 'react'
import { filterEmoteCategories } from '../../chat/lib/emotes'
import { customEmojiSections, EXTERNAL_REASON } from '../lib/customEmojiSections'
import { emojiPickerRows, type EmojiPickerRow } from '../lib/emojiPickerRows'
import { useCustomEmojisStore } from '../store/customEmojisStore'

interface PickerRowsInput {
  search: string
  serverId?: string | null
  /** USE_EXTERNAL_EMOJIS no canal (o backend troca ou recusa o emoji de fora sem ela). */
  allowExternal?: boolean
  /** Com os emojis dos meus servidores (além dos comuns). */
  customs: boolean
}

/** As linhas do seletor: os emojis dos meus servidores (o atual primeiro) e os comuns, filtrados pela busca. */
export function useEmojiPickerRows({ search, serverId, allowExternal = true, customs }: PickerRowsInput): EmojiPickerRow[] {
  const groups = useCustomEmojisStore((s) => s.groups)
  const load = useCustomEmojisStore((s) => s.load)
  useEffect(() => {
    if (customs) void load()
  }, [customs, load])
  return useMemo(() => {
    const mine = customs ? groups : []
    const hidesExternal = !allowExternal && mine.some((g) => g.server_id !== serverId && g.emojis.length > 0)
    return emojiPickerRows({
      notice: hidesExternal ? EXTERNAL_REASON : undefined,
      sections: customEmojiSections(mine, serverId, search, allowExternal),
      categories: filterEmoteCategories(search)
    })
  }, [customs, groups, serverId, search, allowExternal])
}
