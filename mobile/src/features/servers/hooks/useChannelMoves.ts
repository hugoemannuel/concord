import type { Channel, ChannelCategory } from '../api/channels'
import { groupChannelsByCategory } from '../lib/categoryGroups'
import { categoryMenuMove, channelsWithPlacement } from '../lib/categoryLayout'
import { applyTreeToLayout, buildLayoutTree, categoryStepBefore, moveCategoryInTree, moveChannelInTree, type LayoutTree } from '../lib/channelLayoutTree'
import { reorderRows, type ReorderRow, type RowDrop } from '../lib/reorderRows'
import { saveChannelLayout } from '../lib/saveChannelLayout'
import { useServersStore } from '../store/serversStore'

export type MoveDirection = 'up' | 'down'

export interface ChannelMoves {
  categories: ChannelCategory[]
  /** A categoria do canal (null = solto). */
  categoryOf: (channelId: string) => string | null
  /** Está numa categoria, mas com permissões próprias. */
  isUnsynced: (channelId: string) => boolean
  canMoveChannel: (channelId: string, direction: MoveDirection) => boolean
  moveChannel: (channelId: string, direction: MoveDirection) => void
  setCategory: (channelId: string, categoryId: string | null) => void
  canMoveCategory: (categoryId: string, direction: MoveDirection) => boolean
  moveCategory: (categoryId: string, direction: MoveDirection) => void
  /** A lista toda numa coluna, para arrastar. */
  rows: ReorderRow[]
  /** Grava onde a linha arrastada foi solta. */
  drop: (landed: RowDrop) => void
}

const NONE: Channel[] = []

/** Mudar a ordem dos canais e das categorias pelo menu (o arrastar do desktop); null sem a organização carregada. */
export function useChannelMoves(serverId: string): ChannelMoves | null {
  const layout = useServersStore((s) => s.layoutByServer[serverId])
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NONE)
  if (!layout) return null
  const placed = channelsWithPlacement(channels, layout.channels)
  const tree = buildLayoutTree(layout.categories, placed)
  const { uncategorized, groups } = groupChannelsByCategory(layout.categories, placed)
  const save = (next: LayoutTree): void => saveChannelLayout(serverId, applyTreeToLayout(layout, next))

  const step = (channelId: string, direction: MoveDirection) => {
    const group = [uncategorized, ...groups.map((g) => g.channels)].find((list) => list.some((c) => c.id === channelId)) ?? []
    const from = group.findIndex((c) => c.id === channelId)
    return categoryMenuMove(group, from, from + (direction === 'up' ? -1 : 1))
  }

  return {
    categories: layout.categories,
    categoryOf: (channelId) => groups.find((g) => g.channels.some((c) => c.id === channelId))?.category.id ?? null,
    isUnsynced: (channelId) => groups.some((g) => g.channels.some((c) => c.id === channelId && !c.synced)),
    canMoveChannel: (channelId, direction) => step(channelId, direction) !== null,
    moveChannel: (channelId, direction) => {
      const move = step(channelId, direction)
      if (move) save(moveChannelInTree(tree, move.channel, move.category, move.before))
    },
    setCategory: (channelId, categoryId) => save(moveChannelInTree(tree, channelId, categoryId, null)),
    canMoveCategory: (categoryId, direction) => categoryStepBefore(tree, categoryId, direction).ok,
    moveCategory: (categoryId, direction) => {
      const target = categoryStepBefore(tree, categoryId, direction)
      if (target.ok) save(moveCategoryInTree(tree, categoryId, target.before))
    },
    rows: reorderRows(layout.categories, placed),
    drop: (landed) => save(landed.kind === 'category' ? moveCategoryInTree(tree, landed.id, landed.before) : moveChannelInTree(tree, landed.id, landed.category, landed.before))
  }
}
