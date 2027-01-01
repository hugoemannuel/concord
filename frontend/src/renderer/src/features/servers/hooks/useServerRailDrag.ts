import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { placeRailGhost } from '../components/ServerRailDragGhost'
import { menuPointFor, type MenuPoint } from '../lib/menuPoint'
import {
  applyRailDrop,
  computeRailHover,
  computeRailShifts,
  isSameDragSource,
  railAnnouncement,
  railDragPointInList,
  railDropActionKind,
  railPeekCandidate,
  resolveRailDrop,
  sameRailLayout,
  sameRailTarget,
  type RailDragSource,
  type RailDropActionKind,
  type RailDropTarget,
  type RailDropZone,
  type RailEntryRect,
  type RailMemberRect,
  type RailShifts
} from '../lib/serverRailDrop'
import type { RailLayoutItem } from '../lib/serverRailLayout'
import { createPeekTimer, startDragGesture, type GestureEnv } from '../lib/sidebarDragGesture'
import { autoScrollStep } from '../lib/sidebarDrop'
import { useServerLayoutStore } from '../store/serverLayoutStore'

export async function commitRailLayout(nextItems: RailLayoutItem[]): Promise<void> {
  try {
    await useServerLayoutStore.getState().saveLayout(nextItems)
  } catch {
    showToast.error('Não foi possível salvar a ordem dos servidores.')
  }
}

function targetFolderToExpand(
  reconciledItems: readonly RailLayoutItem[],
  source: RailDragSource,
  target: RailDropTarget
): string | null {
  if (source.kind !== 'server') return null
  if (target.scope === 'folder-member') return target.folderId
  if (target.scope === 'top' && target.zone === 'inside') {
    const hit = reconciledItems[target.topIndex]
    return hit?.kind === 'folder' ? hit.id : null
  }
  return null
}

/**
 * Aplica o drop no layout. Pasta nova nasce expandida com nome padrão, sem
 * abrir modal intrusivo; soltar servidor em pasta recolhida também a expande.
 */
export function executeRailDrop(
  reconciledItems: RailLayoutItem[],
  source: RailDragSource | null,
  target: RailDropTarget | null
): string | null {
  if (!source || !target) return null
  const { items, createdFolderId } = applyRailDrop(reconciledItems, source, target)
  if (sameRailLayout(reconciledItems, items)) return null
  const store = useServerLayoutStore.getState()
  if (createdFolderId) store.setFolderCollapsed(createdFolderId, false)
  const expandId = targetFolderToExpand(reconciledItems, source, target)
  if (expandId) store.setFolderCollapsed(expandId, false)
  void commitRailLayout(items)
  return railAnnouncement(reconciledItems, source, target)
}

function readMemberRects(entryEl: Element, topShift: number, shifts: RailShifts): RailMemberRect[] {
  const memberEls = entryEl.querySelectorAll<HTMLElement>('[data-rail-member]')
  const members: RailMemberRect[] = []
  memberEls.forEach((el) => {
    const serverId = el.dataset.railMember ?? ''
    const memberIndex = Number(el.dataset.railMemberIndex ?? '0')
    const offset = topShift + (shifts.members[serverId] ?? 0)
    const rect = el.getBoundingClientRect()
    members.push({ serverId, memberIndex, top: rect.top - offset, bottom: rect.bottom - offset })
  })
  return members
}

/**
 * Lê as posições de todas as entradas do trilho compensando o `translateY`
 * aplicado pelo deslocamento suave — evita feedback loop e tremedeira.
 */
export function readRailEntryRects(scroller: HTMLElement | null, shifts: RailShifts): RailEntryRect[] {
  if (!scroller) return []
  const entries: RailEntryRect[] = []
  scroller.querySelectorAll<HTMLElement>('[data-rail-entry]').forEach((el) => {
    const kind = el.dataset.railEntry === 'folder' ? 'folder' : 'server'
    const id = el.dataset.railId ?? ''
    const topIndex = Number(el.dataset.railIndex ?? '0')
    const topShift = shifts.top[id] ?? 0
    const rect = el.getBoundingClientRect()
    const entry: RailEntryRect = {
      kind,
      id,
      topIndex,
      top: rect.top - topShift,
      bottom: rect.bottom - topShift
    }
    if (kind === 'folder') {
      const collapsed = el.dataset.railCollapsed === 'true'
      entry.collapsed = collapsed
      if (!collapsed) {
        const header = el.querySelector<HTMLElement>('[data-rail-folder-header]')
        if (header) entry.headerBottom = header.getBoundingClientRect().bottom - topShift
        entry.members = readMemberRects(el, topShift, shifts)
      }
    }
    entries.push(entry)
  })
  return entries
}

export function setRailPageDragging(on: boolean): void {
  if (typeof document === 'undefined') return
  document.body.style.userSelect = on ? 'none' : ''
  document.body.style.cursor = on ? 'grabbing' : ''
}

export interface RailHoverState {
  target: RailDropTarget | null
  shifts: RailShifts
  peekId: string | null
  changed: boolean
}

export function computeNextRailHover(
  items: readonly RailLayoutItem[],
  source: RailDragSource,
  scroller: HTMLElement | null,
  x: number,
  y: number,
  prevTarget: RailDropTarget | null,
  prevShifts: RailShifts
): RailHoverState {
  const point = scroller ? railDragPointInList(x, y, scroller.getBoundingClientRect()) : null
  if (!scroller || !point) {
    return { target: null, shifts: EMPTY_SHIFTS, peekId: null, changed: !sameRailTarget(prevTarget, null) }
  }
  const entries = readRailEntryRects(scroller, prevShifts)
  const resolved = resolveRailDrop(items, source, computeRailHover(source, point.y, entries))
  const peekId = railPeekCandidate(source, resolved, entries)
  const changed = !sameRailTarget(prevTarget, resolved)
  return {
    target: resolved,
    shifts: changed ? computeRailShifts(items, resolved) : prevShifts,
    peekId,
    changed
  }
}

export function completeRailDrag(
  items: RailLayoutItem[],
  source: RailDragSource,
  landed: RailDropTarget | null,
  drop: boolean
): string | null {
  setRailPageDragging(false)
  if (!drop || !landed) return null
  return executeRailDrop(items, source, landed)
}

/** A parte do trilho que rola: a área visível do arrasto e a que anda ao chegar perto da borda. */
export function railScroller(el: Element): HTMLElement | null {
  return el.closest<HTMLElement>('[data-rail-scroll]') ?? el.closest<HTMLElement>('[data-dnd="rail-list"]')
}

function scrollRail(scroller: HTMLElement | null, y: number): boolean {
  if (!scroller) return false
  const rect = scroller.getBoundingClientRect()
  const before = scroller.scrollTop
  scroller.scrollTop += autoScrollStep(y, rect.top, rect.bottom)
  return scroller.scrollTop !== before
}

function canStartPress(event: React.PointerEvent<HTMLElement>): boolean {
  return event.button === 0
}

export type RailEntryProps = React.HTMLAttributes<HTMLDivElement> & {
  'data-rail-entry'?: string
  'data-rail-id'?: string
  'data-rail-index'?: string
  'data-rail-collapsed'?: string
}

export type RailDragProps = React.HTMLAttributes<HTMLDivElement> & {
  'data-rail-folder-header'?: string
  'data-rail-member'?: string
  'data-rail-member-index'?: string
}

export interface ServerRailDrag {
  drag: RailDragSource | null
  dropTarget: RailDropTarget | null
  actionKind: RailDropActionKind | null
  announcement: string
  isDragging: (source: RailDragSource) => boolean
  isPeeked: (folderId: string) => boolean
  topZone: (topIndex: number) => RailDropZone | null
  folderMemberZone: (folderId: string, memberIndex: number) => RailDropZone | null
  topShift: (id: string) => number
  memberShift: (serverId: string) => number
  entryProps: (
    kind: 'server' | 'folder',
    id: string,
    topIndex: number,
    collapsed?: boolean
  ) => RailEntryProps
  serverTopDragProps: (
    serverId: string,
    onMenu: (point: MenuPoint) => void
  ) => RailDragProps
  folderHeaderDragProps: (
    folderId: string,
    onMenu: (point: MenuPoint) => void
  ) => RailDragProps
  folderMemberDragProps: (
    folderId: string,
    memberIndex: number,
    serverId: string,
    onMenu: (point: MenuPoint) => void
  ) => RailDragProps
  attachGhost: (element: HTMLElement | null) => void
}

const EMPTY_SHIFTS: RailShifts = { top: {}, members: {} }

/** Liga o arrastar e soltar por ponteiro (mouse e toque) no trilho de servidores. */
export function useServerRailDrag(
  reconciledItems: RailLayoutItem[],
  options: { onDragStart?: () => void } = {}
): ServerRailDrag {
  const [drag, setDrag] = useState<RailDragSource | null>(null)
  const [dropTarget, setDropTarget] = useState<RailDropTarget | null>(null)
  const [peeked, setPeeked] = useState<string[]>([])
  const [announcement, setAnnouncement] = useState('')

  const latest = useRef({ items: reconciledItems, onDragStart: options.onDragStart })
  useEffect(() => {
    latest.current = { items: reconciledItems, onDragStart: options.onDragStart }
  })

  const targetNow = useRef<RailDropTarget | null>(null)
  const shiftsNow = useRef<RailShifts>(EMPTY_SHIFTS)
  const ghost = useRef<HTMLElement | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const cancelGesture = useRef<(() => void) | null>(null)

  const peek = useMemo(
    () =>
      createPeekTimer((folderId) =>
        setPeeked((ids) => (ids.includes(folderId) ? ids : [...ids, folderId]))
      ),
    []
  )

  useEffect(() => () => cancelGesture.current?.(), [])

  const updateHover = (
    source: RailDragSource,
    scroller: HTMLElement | null,
    x: number,
    y: number
  ): void => {
    const next = computeNextRailHover(
      latest.current.items,
      source,
      scroller,
      x,
      y,
      targetNow.current,
      shiftsNow.current
    )
    peek.hover(next.peekId)
    if (!next.changed) return
    targetNow.current = next.target
    shiftsNow.current = next.shifts
    setDropTarget(next.target)
  }

  const finish = (source: RailDragSource, drop: boolean): void => {
    const landed = targetNow.current
    const items = latest.current.items
    peek.hover(null)
    targetNow.current = null
    shiftsNow.current = EMPTY_SHIFTS
    cancelGesture.current = null
    setDropTarget(null)
    setDrag(null)
    setPeeked([])
    const message = completeRailDrag(items, source, landed, drop)
    if (message) setAnnouncement(message)
  }

  const press =
    (source: RailDragSource, onMenu: (point: MenuPoint) => void) =>
    (event: React.PointerEvent<HTMLElement>): void => {
      if (!canStartPress(event)) return
      cancelGesture.current?.()
      const el = event.currentTarget
      const scroller = railScroller(el)
      pointer.current = { x: event.clientX, y: event.clientY }
      const env: GestureEnv = {
        events: window,
        requestFrame: (cb) => requestAnimationFrame(cb),
        cancelFrame: (id) => cancelAnimationFrame(id),
        activate: () => {
          latest.current.onDragStart?.()
          setDrag(source)
          setRailPageDragging(true)
          navigator.vibrate?.(10)
        },
        move: (x, y) => {
          pointer.current = { x, y }
          placeRailGhost(ghost.current, pointer.current)
          updateHover(source, scroller, x, y)
        },
        autoScroll: (y) => scrollRail(scroller, y),
        finish: (drop) => finish(source, drop),
        onHoldTap: () => onMenu(menuPointFor({ clientX: 0, clientY: 0 }, el.getBoundingClientRect()))
      }
      cancelGesture.current = startDragGesture(env, {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        x: event.clientX,
        y: event.clientY
      })
    }

  const attachGhost = useCallback((element: HTMLElement | null) => {
    ghost.current = element
    placeRailGhost(element, pointer.current)
  }, [])

  const shifts = useMemo(
    () => (drag ? computeRailShifts(reconciledItems, dropTarget) : EMPTY_SHIFTS),
    [drag, reconciledItems, dropTarget]
  )

  return {
    drag,
    dropTarget,
    actionKind: railDropActionKind(reconciledItems, drag, dropTarget),
    announcement,
    isDragging: (source) => isSameDragSource(drag, source),
    isPeeked: (folderId) => peeked.includes(folderId),
    topZone: (topIndex) =>
      dropTarget?.scope === 'top' && dropTarget.topIndex === topIndex ? dropTarget.zone : null,
    folderMemberZone: (folderId, memberIndex) =>
      dropTarget?.scope === 'folder-member' &&
      dropTarget.folderId === folderId &&
      dropTarget.memberIndex === memberIndex
        ? dropTarget.zone
        : null,
    topShift: (id) => shifts.top[id] ?? 0,
    memberShift: (serverId) => shifts.members[serverId] ?? 0,
    entryProps: (kind, id, topIndex, collapsed) => ({
      'data-rail-entry': kind,
      'data-rail-id': id,
      'data-rail-index': String(topIndex),
      'data-rail-collapsed': kind === 'folder' ? String(Boolean(collapsed)) : undefined
    }),
    serverTopDragProps: (serverId, onMenu) => ({
      onPointerDown: press({ kind: 'server', serverId, folderId: null }, onMenu)
    }),
    folderHeaderDragProps: (folderId, onMenu) => ({
      'data-rail-folder-header': 'true',
      onPointerDown: press({ kind: 'folder', folderId }, onMenu)
    }),
    folderMemberDragProps: (folderId, memberIndex, serverId, onMenu) => ({
      'data-rail-member': serverId,
      'data-rail-member-index': String(memberIndex),
      onPointerDown: press({ kind: 'server', serverId, folderId }, onMenu)
    }),
    attachGhost
  }
}
