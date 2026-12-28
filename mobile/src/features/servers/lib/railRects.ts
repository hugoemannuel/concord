import type { RailDragSource, RailEntryRect } from './serverRailDrop'
import type { RailLayoutItem } from './serverRailLayout'

/** Onde um item do trilho está (o do servidor de uma pasta aberta, contado a partir da pasta). */
export interface RailBox {
  y: number
  height: number
}

export type RailBoxes = ReadonlyMap<string, RailBox>

/** A altura do ícone: também a do cabeçalho de uma pasta aberta. */
export const RAIL_ICON = 48

/** As caixas medidas na tela, na ordem do trilho; o que ainda não foi medido fica de fora. */
export function railRects(items: readonly RailLayoutItem[], boxes: RailBoxes, collapsed: Record<string, boolean>): RailEntryRect[] {
  return items.flatMap((item, topIndex): RailEntryRect[] => {
    const id = item.kind === 'server' ? item.server_id : item.id
    const box = boxes.get(id)
    if (!box) return []
    const rect = { kind: item.kind, topIndex, id, top: box.y, bottom: box.y + box.height }
    if (item.kind === 'server') return [rect]
    if (collapsed[id]) return [{ ...rect, collapsed: true }]
    const members = item.server_ids.flatMap((serverId, memberIndex) => {
      const inner = boxes.get(serverId)
      return inner ? [{ serverId, memberIndex, top: box.y + inner.y, bottom: box.y + inner.y + inner.height }] : []
    })
    return [{ ...rect, collapsed: false, headerBottom: box.y + RAIL_ICON, members }]
  })
}

const within = (y: number, box: { top: number; bottom: number }): boolean => y >= box.top && y <= box.bottom

/** O que está embaixo do dedo: um servidor (avulso ou de uma pasta aberta) ou a pasta. null = um vão. */
export function railItemAt(y: number, rects: readonly RailEntryRect[]): RailDragSource | null {
  const hit = rects.find((rect) => within(y, rect))
  if (!hit) return null
  if (hit.kind === 'server') return { kind: 'server', serverId: hit.id, folderId: null }
  const member = hit.members?.find((m) => within(y, m))
  if (member) return { kind: 'server', serverId: member.serverId, folderId: hit.id }
  return !hit.members || y <= (hit.headerBottom ?? hit.bottom) ? { kind: 'folder', folderId: hit.id } : null
}
