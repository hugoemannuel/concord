import { useEffect, useMemo } from 'react'
import type { PickerRailEntry } from '../../emojis/components/PickerRail'
import type { PickerSection } from '../../emojis/lib/pickerRows'
import { externalNotice, frequentItems, serverSections } from '../../emojis/lib/pickerSections'
import { rankedRecent, useRecentExpressions } from '../../emojis/store/recentExpressions'
import { useServersStore } from '../../servers/store/serversStore'
import type { ServerSticker } from '../api/stickers'
import { filterPacks } from '../lib/stickerPacks'
import { useStickersStore } from '../store/stickersStore'
import { useStickerPacks } from './useStickerPacks'

const FREQUENT_LIMIT = 6
const FREQUENT = 'frequent'

/**
 * As seções da aba de figurinhas: os pacotes do app na temporada, as usadas com frequência e as dos meus servidores (o
 * atual primeiro). Sem `allowExternal`, só as do servidor atual e as do app.
 */
export function useStickerPicker({ search, serverId, allowExternal }: { search: string; serverId?: string | null; allowExternal: boolean }) {
  const groups = useStickersStore((s) => s.groups)
  const status = useStickersStore((s) => s.status)
  const allPacks = useStickerPacks(true)
  const recent = useRecentExpressions((s) => s.sticker)
  const current = useServersStore((s) => (serverId ? s.servers.find((sv) => sv.id === serverId) : undefined))
  useEffect(() => {
    useRecentExpressions.getState().load()
    void useStickersStore.getState().load()
  }, [])

  const packs = useMemo(() => filterPacks(allPacks, search), [allPacks, search])
  const servers = useMemo(() => serverSections({ groups, current, search, allowExternal }), [groups, current, search, allowExternal])
  const frequent = useMemo(() => {
    if (search.trim()) return []
    const usable = [...allPacks.flatMap((p) => p.stickers), ...groups.filter((g) => allowExternal || g.server.id === serverId).flatMap((g) => g.items)]
    const byId = new Map(usable.map((s): [string, ServerSticker] => [s.id, s]))
    return frequentItems(rankedRecent(recent), (id) => byId.get(id), [], FREQUENT_LIMIT)
  }, [search, allPacks, groups, recent, allowExternal, serverId])

  const sections = useMemo(
    (): PickerSection<ServerSticker>[] => [
      ...packs.map((p) => ({ id: `pack:${p.id}`, title: p.name, items: p.stickers })),
      ...(frequent.length ? [{ id: FREQUENT, title: 'Usados com frequência', items: frequent }] : []),
      ...servers.map((s) => ({ id: s.server.id, title: s.server.name, items: s.items, empty: 'Nenhuma figurinha no servidor ainda.' }))
    ],
    [packs, frequent, servers]
  )
  const rail = useMemo(
    (): PickerRailEntry[] =>
      search.trim()
        ? []
        : [
            ...packs.map((p): PickerRailEntry => ({ section: `pack:${p.id}`, label: p.name, icon: 'gift-outline' })),
            ...(frequent.length ? [{ section: FREQUENT, label: 'Usados com frequência', icon: 'time-outline' } as const] : []),
            ...servers.map((s): PickerRailEntry => ({ section: s.server.id, label: s.server.name, server: s.server }))
          ],
    [search, packs, frequent, servers]
  )
  return {
    sections,
    rail,
    status,
    retry: () => void useStickersStore.getState().load(),
    notice: externalNotice(groups, serverId ?? undefined, allowExternal),
    count: groups.find((g) => g.server.id === serverId)?.items.length ?? 0
  }
}
