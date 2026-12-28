import { realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { strokesOf, useDrawingStore } from '../store/drawingStore'
import { LASER_MS, type DrawPoint, type DrawStroke } from './drawing'

const drawings = () => useDrawingStore.getState()
const myId = (): string => useAuthStore.getState().user?.id ?? ''
const isMine = (callId: string): boolean => useCallSessionStore.getState().callId === callId

/** Põe na tela; o laser sai sozinho. */
function show(stroke: DrawStroke): void {
  drawings().add(stroke)
  if (stroke.tool === 'laser') setTimeout(() => drawings().remove(stroke.sharer_id, stroke.id), LASER_MS)
}

/** O que chega dos outros. O servidor devolve também o meu, que já está na tela. */
export const DRAW_HANDLERS = {
  'call:screen_draw': (p: { call_id: string; stroke?: DrawStroke }): void => {
    if (isMine(p.call_id) && p.stroke?.points?.length && p.stroke.user_id !== myId()) show(p.stroke)
  },
  'call:screen_draw_undo': (p: { call_id: string; sharer_id: string; stroke_id: string }): void => {
    if (isMine(p.call_id)) drawings().remove(p.sharer_id, p.stroke_id)
  },
  'call:screen_draw_clear': (p: { call_id: string; sharer_id: string }): void => {
    if (isMine(p.call_id)) drawings().clear(p.sharer_id)
  }
}

function send(type: string, payload: Record<string, unknown>): void {
  const { callId } = useCallSessionStore.getState()
  if (callId) realtime.sendEvent(type, { call_id: callId, ...payload })
}

let count = 0

/** Terminei um traço: aparece para mim na hora e vai para todo mundo da chamada. */
export function sendStroke(sharerId: string, points: DrawPoint[]): void {
  const { tool, color, width } = drawings().pen
  if (tool === 'eraser' || points.length === 0) return
  const now = Date.now()
  const stroke: DrawStroke = { id: `st_${now.toString(36)}_${count++}`, sharer_id: sharerId, user_id: myId(), tool, color, width, points, created_at: now, fade_out: tool === 'laser' }
  show(stroke)
  send('call:screen_draw', { sharer_id: sharerId, stroke })
}

export function eraseStroke(sharerId: string, strokeId: string): void {
  drawings().remove(sharerId, strokeId)
  send('call:screen_draw_undo', { sharer_id: sharerId, stroke_id: strokeId })
}

/** Desfaz o meu último traço. */
export function undoStroke(sharerId: string): void {
  const last = strokesOf(sharerId)(drawings()).findLast((s) => s.user_id === myId())
  if (last) eraseStroke(sharerId, last.id)
}

/** Limpa os desenhos de todo mundo nesta transmissão (como no desktop). */
export function clearStrokes(sharerId: string): void {
  drawings().clear(sharerId)
  send('call:screen_draw_clear', { sharer_id: sharerId })
}
