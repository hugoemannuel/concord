// Regras puras de hit-testing, deslocamento visual, peek e transformação de
// layout para o arrasto da barra lateral de servidores (eventos de ponteiro).
// Sem React e sem DOM direto.
import { insertionToTarget } from './channelOrder'
import {
  addServerToFolder,
  groupServersIntoFolder,
  moveFolderServer,
  moveTopLevelItem,
  placeServerAtTopLevel,
  type RailLayoutItem
} from './serverRailLayout'

export const RAIL_OUTSIDE_MARGIN = 80
export const RAIL_SHIFT_PX = 5

export type RailDragSource =
  | { kind: 'server'; serverId: string; folderId: string | null }
  | { kind: 'folder'; folderId: string }

export type RailDropZone = 'before' | 'inside' | 'after'

export type RailDropTarget =
  | { scope: 'top'; topIndex: number; zone: RailDropZone; targetId: string }
  | {
      scope: 'folder-member'
      folderId: string
      memberIndex: number
      zone: 'before' | 'after'
      targetId: string
    }

export type RailDropActionKind = 'move' | 'create-folder' | 'add-to-folder'

export interface RailMemberRect {
  serverId: string
  memberIndex: number
  top: number
  bottom: number
}

export interface RailEntryRect {
  kind: 'server' | 'folder'
  topIndex: number
  id: string
  top: number
  bottom: number
  collapsed?: boolean
  headerBottom?: number
  members?: RailMemberRect[]
}

export interface RailShifts {
  top: Record<string, number>
  members: Record<string, number>
}

export function isSameDragSource(a: RailDragSource | null, b: RailDragSource): boolean {
  if (!a || a.kind !== b.kind) return false
  if (a.kind === 'folder' && b.kind === 'folder') return a.folderId === b.folderId
  return a.kind === 'server' && b.kind === 'server' && a.serverId === b.serverId
}

function sameScopeTarget(a: RailDropTarget, b: RailDropTarget): boolean {
  if (a.scope === 'top' && b.scope === 'top') return a.topIndex === b.topIndex
  if (a.scope === 'folder-member' && b.scope === 'folder-member') {
    return a.folderId === b.folderId && a.memberIndex === b.memberIndex
  }
  return false
}

export function sameRailTarget(a: RailDropTarget | null, b: RailDropTarget | null): boolean {
  if (a === b) return true
  if (!a || !b || a.scope !== b.scope) return false
  return a.zone === b.zone && a.targetId === b.targetId && sameScopeTarget(a, b)
}

function sameLayoutItem(a: RailLayoutItem, b: RailLayoutItem): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'server' && b.kind === 'server') return a.server_id === b.server_id
  if (a.kind !== 'folder' || b.kind !== 'folder') return false
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.server_ids.length === b.server_ids.length &&
    a.server_ids.every((id, i) => id === b.server_ids[i])
  )
}

/** Compara se dois layouts representam exatamente a mesma organização. */
export function sameRailLayout(a: readonly RailLayoutItem[], b: readonly RailLayoutItem[]): boolean {
  return a.length === b.length && a.every((item, i) => sameLayoutItem(item, b[i]))
}

/** Retorna null quando o ponteiro se afasta demais lateralmente; limita `y` à área visível da lista. */
export function railDragPointInList(
  x: number,
  y: number,
  rect: { left: number; right: number; top: number; bottom: number }
): { x: number; y: number } | null {
  if (x < rect.left - RAIL_OUTSIDE_MARGIN || x > rect.right + RAIL_OUTSIDE_MARGIN) return null
  return {
    x,
    y: Math.min(Math.max(y, rect.top + 1), rect.bottom - 1)
  }
}

function isSelfEntry(drag: RailDragSource, entry: RailEntryRect): boolean {
  return drag.kind === entry.kind && (drag.kind === 'folder' ? drag.folderId : drag.serverId) === entry.id
}

function topTarget(entry: RailEntryRect, zone: RailDropZone): RailDropTarget {
  return { scope: 'top', topIndex: entry.topIndex, zone, targetId: entry.id }
}

function ratioIn(y: number, top: number, bottom: number): number {
  const height = bottom - top
  return height <= 0 ? 0.5 : (y - top) / height
}

function hoverServerOnServer(drag: RailDragSource, y: number, entry: RailEntryRect): RailDropTarget | null {
  if (isSelfEntry(drag, entry)) return null
  const r = ratioIn(y, entry.top, entry.bottom)
  if (r < 0.32) return topTarget(entry, 'before')
  if (r > 0.68) return topTarget(entry, 'after')
  return topTarget(entry, 'inside')
}

function hoverServerOnCollapsedFolder(
  drag: Extract<RailDragSource, { kind: 'server' }>,
  y: number,
  entry: RailEntryRect
): RailDropTarget | null {
  const r = ratioIn(y, entry.top, entry.bottom)
  if (r < 0.25) return topTarget(entry, 'before')
  if (r > 0.75) return topTarget(entry, 'after')
  return drag.folderId === entry.id ? null : topTarget(entry, 'inside')
}

function hoverFolderMembers(
  drag: Extract<RailDragSource, { kind: 'server' }>,
  folderId: string,
  y: number,
  members: readonly RailMemberRect[]
): RailDropTarget | null {
  for (let i = 0; i < members.length; i++) {
    const m = members[i]
    if (y <= m.bottom) {
      if (drag.serverId === m.serverId) return null
      const zone = ratioIn(y, m.top, m.bottom) < 0.5 ? 'before' : 'after'
      return { scope: 'folder-member', folderId, memberIndex: m.memberIndex, zone, targetId: m.serverId }
    }
    const next = members[i + 1]
    if (next && y < next.top) {
      const mid = (m.bottom + next.top) / 2
      if (y < mid) {
        return drag.serverId === m.serverId
          ? null
          : { scope: 'folder-member', folderId, memberIndex: m.memberIndex, zone: 'after', targetId: m.serverId }
      }
      return drag.serverId === next.serverId
        ? null
        : { scope: 'folder-member', folderId, memberIndex: next.memberIndex, zone: 'before', targetId: next.serverId }
    }
  }
  return null
}

function hoverFolderHeader(
  drag: Extract<RailDragSource, { kind: 'server' }>,
  y: number,
  entry: RailEntryRect,
  headerBottom: number,
  first?: RailMemberRect
): RailDropTarget | null {
  if (ratioIn(y, entry.top, headerBottom) < 0.3) return topTarget(entry, 'before')
  if (drag.folderId !== entry.id) return topTarget(entry, 'inside')
  if (!first || drag.serverId === first.serverId) return null
  return {
    scope: 'folder-member',
    folderId: entry.id,
    memberIndex: first.memberIndex,
    zone: 'before',
    targetId: first.serverId
  }
}

function hoverServerOnOpenFolder(
  drag: Extract<RailDragSource, { kind: 'server' }>,
  y: number,
  entry: RailEntryRect
): RailDropTarget | null {
  const members = entry.members ?? []
  const headerBottom = entry.headerBottom ?? entry.top + 48
  if (y <= headerBottom) return hoverFolderHeader(drag, y, entry, headerBottom, members[0])
  const last = members[members.length - 1]
  if (last && y <= last.bottom) return hoverFolderMembers(drag, entry.id, y, members)
  return topTarget(entry, 'after')
}

function hoverEntry(drag: RailDragSource, y: number, entry: RailEntryRect): RailDropTarget | null {
  if (drag.kind === 'folder') {
    if (isSelfEntry(drag, entry)) return null
    return topTarget(entry, ratioIn(y, entry.top, entry.bottom) < 0.5 ? 'before' : 'after')
  }
  if (entry.kind === 'server') return hoverServerOnServer(drag, y, entry)
  if (entry.collapsed) return hoverServerOnCollapsedFolder(drag, y, entry)
  return hoverServerOnOpenFolder(drag, y, entry)
}

function hoverEdge(drag: RailDragSource, entry: RailEntryRect, zone: 'before' | 'after'): RailDropTarget | null {
  return isSelfEntry(drag, entry) ? null : topTarget(entry, zone)
}

/** Hit-testing contínuo do trilho (sem zonas mortas acima, abaixo ou nos vãos). */
export function computeRailHover(
  drag: RailDragSource,
  y: number,
  entries: readonly RailEntryRect[]
): RailDropTarget | null {
  if (entries.length === 0) return null
  if (y < entries[0].top) return hoverEdge(drag, entries[0], 'before')
  const last = entries[entries.length - 1]
  if (y > last.bottom) return hoverEdge(drag, last, 'after')

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    if (y <= entry.bottom) return hoverEntry(drag, y, entry)
    const next = entries[i + 1]
    if (next && y < next.top) {
      const mid = (entry.bottom + next.top) / 2
      return y < mid ? hoverEdge(drag, entry, 'after') : hoverEdge(drag, next, 'before')
    }
  }
  return null
}

function applyTopFolderDrop(
  items: readonly RailLayoutItem[],
  folderId: string,
  topIndex: number,
  zone: RailDropZone
): RailLayoutItem[] {
  const from = items.findIndex((i) => i.kind === 'folder' && i.id === folderId)
  if (from < 0) return [...items]
  const insertion = zone === 'before' ? topIndex : topIndex + 1
  return moveTopLevelItem(items, from, insertionToTarget(from, insertion))
}

function applyTopServerDrop(
  items: readonly RailLayoutItem[],
  serverId: string,
  target: Extract<RailDropTarget, { scope: 'top' }>,
  makeFolderId: () => string
): { items: RailLayoutItem[]; createdFolderId?: string } {
  if (target.zone !== 'inside') {
    const insertion = target.zone === 'before' ? target.topIndex : target.topIndex + 1
    const from = items.findIndex((i) => i.kind === 'server' && i.server_id === serverId)
    if (from >= 0) {
      return { items: moveTopLevelItem(items, from, insertionToTarget(from, insertion)) }
    }
    return { items: placeServerAtTopLevel(items, serverId, insertion) }
  }
  const hit = items[target.topIndex]
  if (hit?.kind === 'folder') {
    return { items: addServerToFolder(items, hit.id, serverId) }
  }
  const createdFolderId = makeFolderId()
  return {
    items: groupServersIntoFolder(items, target.targetId, serverId, createdFolderId),
    createdFolderId
  }
}

function applyFolderMemberServerDrop(
  items: readonly RailLayoutItem[],
  drag: Extract<RailDragSource, { kind: 'server' }>,
  target: Extract<RailDropTarget, { scope: 'folder-member' }>
): RailLayoutItem[] {
  const insertion = target.zone === 'before' ? target.memberIndex : target.memberIndex + 1
  const folder = items.find((i) => i.kind === 'folder' && i.id === target.folderId)
  if (drag.folderId === target.folderId && folder?.kind === 'folder') {
    const from = folder.server_ids.indexOf(drag.serverId)
    if (from < 0) return [...items]
    return moveFolderServer(items, target.folderId, from, insertionToTarget(from, insertion))
  }
  return addServerToFolder(items, target.folderId, drag.serverId, insertion)
}

/** Aplica o soltar sobre o layout e informa se uma pasta nova acabou de nascer. */
export function applyRailDrop(
  items: readonly RailLayoutItem[],
  drag: RailDragSource,
  target: RailDropTarget,
  makeFolderId: () => string = () => crypto.randomUUID()
): { items: RailLayoutItem[]; createdFolderId?: string } {
  if (target.scope === 'top') {
    if (drag.kind === 'folder') {
      return { items: applyTopFolderDrop(items, drag.folderId, target.topIndex, target.zone) }
    }
    return applyTopServerDrop(items, drag.serverId, target, makeFolderId)
  }
  if (drag.kind !== 'server') return { items: [...items] }
  return { items: applyFolderMemberServerDrop(items, drag, target) }
}

/** Devolve o alvo somente se soltar ali realmente mudar o layout (indicador honesto). */
export function resolveRailDrop(
  items: readonly RailLayoutItem[],
  drag: RailDragSource,
  hover: RailDropTarget | null
): RailDropTarget | null {
  if (!hover) return null
  const next = applyRailDrop(items, drag, hover, () => '__probe__')
  return sameRailLayout(items, next.items) ? null : hover
}

/** Pasta recolhida que se abre temporariamente quando um servidor para sobre ela. */
export function railPeekCandidate(
  drag: RailDragSource,
  target: RailDropTarget | null,
  entries: readonly RailEntryRect[]
): string | null {
  if (drag.kind !== 'server' || target?.scope !== 'top' || target.zone !== 'inside') return null
  if (drag.folderId === target.targetId) return null
  const hit = entries.find((e) => e.kind === 'folder' && e.id === target.targetId)
  return hit?.collapsed ? hit.id : null
}

function itemKey(item: RailLayoutItem): string {
  return item.kind === 'server' ? item.server_id : item.id
}

function applyPairShift(map: Record<string, number>, beforeId?: string, afterId?: string): void {
  if (beforeId) map[beforeId] = -RAIL_SHIFT_PX
  if (afterId) map[afterId] = RAIL_SHIFT_PX
}

/** Deslocamento suave dos vizinhos abrindo espaço onde o item vai cair. */
export function computeRailShifts(
  items: readonly RailLayoutItem[],
  target: RailDropTarget | null
): RailShifts {
  const shifts: RailShifts = { top: {}, members: {} }
  if (!target || target.zone === 'inside') return shifts
  if (target.scope === 'top') {
    const insertion = target.zone === 'before' ? target.topIndex : target.topIndex + 1
    const before = items[insertion - 1]
    const after = items[insertion]
    applyPairShift(shifts.top, before ? itemKey(before) : undefined, after ? itemKey(after) : undefined)
    return shifts
  }
  const folder = items.find((i) => i.kind === 'folder' && i.id === target.folderId)
  if (folder?.kind !== 'folder') return shifts
  const insertion = target.zone === 'before' ? target.memberIndex : target.memberIndex + 1
  applyPairShift(shifts.members, folder.server_ids[insertion - 1], folder.server_ids[insertion])
  return shifts
}

/** Tipo semântico da operação prevista para estilizar o fantasma e o alvo. */
export function railDropActionKind(
  items: readonly RailLayoutItem[],
  drag: RailDragSource | null,
  target: RailDropTarget | null
): RailDropActionKind | null {
  if (!drag || !target) return null
  if (target.scope === 'top' && target.zone === 'inside') {
    return items[target.topIndex]?.kind === 'folder' ? 'add-to-folder' : 'create-folder'
  }
  if (target.scope === 'folder-member' && drag.kind === 'server' && drag.folderId !== target.folderId) {
    return 'add-to-folder'
  }
  return 'move'
}

/** Frase curta em português para região sr-only ao concluir um arrasto. */
export function railAnnouncement(
  items: readonly RailLayoutItem[],
  drag: RailDragSource,
  target: RailDropTarget
): string {
  const kind = railDropActionKind(items, drag, target)
  if (kind === 'create-folder') return 'Pasta criada com os servidores.'
  if (kind === 'add-to-folder') {
    const folderId = target.scope === 'folder-member' ? target.folderId : target.targetId
    const folder = items.find((i) => i.kind === 'folder' && i.id === folderId)
    return folder?.kind === 'folder' ? `Servidor movido para a pasta ${folder.name}.` : 'Servidor movido para a pasta.'
  }
  return 'Ordem atualizada.'
}
