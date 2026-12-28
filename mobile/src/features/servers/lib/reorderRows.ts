// As contas de "Organizar canais": a lista numa coluna só, onde cada linha fica enquanto se arrasta e onde ela foi parar.
import type { Channel, ChannelCategory, ChannelType } from '../api/channels'
import { groupChannelsByCategory } from './categoryGroups'

export interface ReorderRow {
  kind: 'category' | 'channel'
  id: string
  name: string
  type?: ChannelType
}

/** A linha que o dedo segura e onde ela cairia. */
export interface RowDrag {
  id: string
  /** O lugar, contado entre as linhas que aparecem. */
  to: number
  /** Em que linha da tela começa a lista: arrastando uma categoria, as outras se juntam em volta dela. */
  base: number
}

/** Os canais soltos no topo e, depois, cada categoria seguida dos canais dela. */
export function reorderRows(categories: ChannelCategory[], channels: (Pick<Channel, 'id' | 'name' | 'type'> & { category_id?: string | null })[]): ReorderRow[] {
  const { uncategorized, groups } = groupChannelsByCategory(categories, channels)
  const row = ({ id, name, type }: Pick<Channel, 'id' | 'name' | 'type'>): ReorderRow => ({ kind: 'channel', id, name, type })
  return [...uncategorized.map(row), ...groups.flatMap(({ category, channels: group }): ReorderRow[] => [{ kind: 'category', id: category.id, name: category.name }, ...group.map(row)])]
}

/** Arrastando uma categoria só elas aparecem: a categoria leva os canais junto. */
function visibleRows(rows: ReorderRow[], draggedId: string): ReorderRow[] {
  return rows.find((r) => r.id === draggedId)?.kind === 'category' ? rows.filter((r) => r.kind === 'category') : rows
}

/** A ordem que a tela mostra com a linha arrastada já no lugar novo. */
export function previewRows(rows: ReorderRow[], drag: RowDrag | null): ReorderRow[] {
  if (!drag) return rows
  const visible = visibleRows(rows, drag.id)
  const moving = visible.find((r) => r.id === drag.id)
  if (!moving) return rows
  const rest = visible.filter((r) => r !== moving)
  return [...rest.slice(0, drag.to), moving, ...rest.slice(drag.to)]
}

const indexIn = (rows: ReorderRow[], id: string): number => rows.findIndex((r) => r.id === id)

/** O dedo pegou a linha: ela ainda está no lugar dela. */
export function startDrag(rows: ReorderRow[], id: string): RowDrag {
  const to = indexIn(visibleRows(rows, id), id)
  return { id, to, base: indexIn(rows, id) - to }
}

/** O dedo andou. `y` é o meio da linha arrastada, a partir do topo da lista. */
export function dragTo(rows: ReorderRow[], drag: RowDrag, y: number, rowHeight: number): RowDrag {
  const last = visibleRows(rows, drag.id).length - 1
  const to = Math.min(last, Math.max(0, Math.floor(y / rowHeight) - drag.base))
  return to === drag.to ? drag : { ...drag, to }
}

export type RowDrop = { kind: 'channel'; id: string; category: string | null; before: string | null } | { kind: 'category'; id: string; before: string | null }

/** Onde a linha foi parar: o canal entra na categoria do título logo acima, antes do canal de baixo. No mesmo lugar, null. */
export function dropOf(rows: ReorderRow[], drag: RowDrag): RowDrop | null {
  const shown = previewRows(rows, drag)
  const at = indexIn(shown, drag.id)
  if (at < 0 || at === indexIn(visibleRows(rows, drag.id), drag.id)) return null
  const { kind, id } = shown[at]
  const next = shown[at + 1]
  const before = next?.kind === kind ? next.id : null
  if (kind === 'category') return { kind, id, before }
  return { kind, id, before, category: shown.slice(0, at).findLast((r) => r.kind === 'category')?.id ?? null }
}

const EDGE = 64
const STEP = 9

/** Perto da borda, a lista anda sozinha: para cima, para baixo ou parada. */
export function edgeScroll(y: number, viewport: number): number {
  if (viewport <= 0) return 0
  if (y < EDGE) return -STEP
  return y > viewport - EDGE ? STEP : 0
}
