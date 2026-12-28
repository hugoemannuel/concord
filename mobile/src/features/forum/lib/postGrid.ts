import { MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import type { Post } from '../api/forum'
import type { ForumLayout } from '../store/forumLayoutStore'

/** Menor largura de um cartão da galeria: no celular em pé cabe um; deitado ou no tablet, dois ou mais. */
const MIN_CARD = 256

export function gridColumns(layout: ForumLayout, screenWidth: number): number {
  if (layout === 'list') return 1
  const room = Math.min(screenWidth, MAX_CONTENT_WIDTH) - spacing.md * 2
  return Math.max(1, Math.floor((room + spacing.sm) / (MIN_CARD + spacing.sm)))
}

/** Os posts em linhas de `columns` cartões. */
export function postRows(posts: Post[], columns: number): Post[][] {
  const rows: Post[][] = []
  for (let i = 0; i < posts.length; i += columns) rows.push(posts.slice(i, i + columns))
  return rows
}
