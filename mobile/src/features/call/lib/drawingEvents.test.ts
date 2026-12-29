import { realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useDrawingStore, visibleStrokes } from '../store/drawingStore'
import { handleCallEvent } from './callEvents'
import type { DrawStroke } from './drawing'
import { clearStrokes, sendStroke, undoStroke } from './drawingEvents'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn() } }))

const send = jest.mocked(realtime.sendEvent)
const shown = (id = 'u1') => visibleStrokes(id)(useDrawingStore.getState()).map((s) => s.id)
const theirs = (over: Partial<DrawStroke> = {}): DrawStroke => ({ id: 'x', sharer_id: 'u1', user_id: 'u2', tool: 'pen', color: '#fff', width: 4, points: [{ x: 0, y: 0 }], created_at: 1, ...over })
const receive = (type: string, payload: object) => handleCallEvent({ type, payload: { call_id: 'c1', ...payload } } as never, 'me')

beforeEach(() => {
  jest.clearAllMocks()
  useDrawingStore.getState().reset()
  useDrawingStore.getState().setPen({ tool: 'pen', color: '#ef4444', width: 4 })
  useAuthStore.setState({ user: { id: 'me' } as never })
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'ch', name: 'Geral' })
})

describe('desenhar na transmissão', () => {
  it('o meu traço aparece na hora, vai para a chamada e não duplica quando o servidor devolve', () => {
    sendStroke('u1', [{ x: 0.1, y: 0.2 }])
    const [, payload] = send.mock.calls[0]! as [string, { stroke: DrawStroke }]
    expect(send).toHaveBeenCalledWith('call:screen_draw', { call_id: 'c1', sharer_id: 'u1', stroke: expect.objectContaining({ tool: 'pen', color: '#ef4444', width: 4, points: [{ x: 0.1, y: 0.2 }] }) })
    receive('call:screen_draw', { stroke: payload.stroke })
    expect(shown()).toEqual([payload.stroke.id])
  })

  it('o traço dos outros chega, é desfeito e limpo; o de outra chamada não entra', () => {
    receive('call:screen_draw', { stroke: theirs() })
    receive('call:screen_draw', { call_id: 'c9', stroke: theirs({ id: 'y' }) })
    expect(shown()).toEqual(['x'])
    receive('call:screen_draw_undo', { sharer_id: 'u1', stroke_id: 'x' })
    expect(shown()).toEqual([])
    receive('call:screen_draw', { stroke: theirs() })
    receive('call:screen_draw_clear', { sharer_id: 'u1' })
    expect(shown()).toEqual([])
  })

  it('desfazer tira só o meu último; limpar tira tudo e avisa todos', () => {
    sendStroke('u1', [{ x: 0, y: 0 }])
    receive('call:screen_draw', { stroke: theirs() })
    undoStroke('u1')
    expect(shown()).toEqual(['x'])
    expect(send).toHaveBeenLastCalledWith('call:screen_draw_undo', { call_id: 'c1', sharer_id: 'u1', stroke_id: expect.any(String) })
    send.mockClear()
    undoStroke('u1')
    expect(send).not.toHaveBeenCalled()
    clearStrokes('u1')
    expect(shown()).toEqual([])
    expect(send).toHaveBeenLastCalledWith('call:screen_draw_clear', { call_id: 'c1', sharer_id: 'u1' })
  })

  it('o laser some sozinho', () => {
    jest.useFakeTimers()
    receive('call:screen_draw', { stroke: theirs({ tool: 'laser' }) })
    expect(shown()).toEqual(['x'])
    jest.advanceTimersByTime(2500)
    expect(shown()).toEqual([])
    jest.useRealTimers()
  })

  it('esconder vale só para aquela transmissão, e a que acabou volta ao padrão', () => {
    receive('call:screen_draw', { stroke: theirs() })
    useDrawingStore.getState().toggleHidden('u1')
    expect(shown()).toEqual([])
    useDrawingStore.getState().prune(['u2'])
    receive('call:screen_draw', { stroke: theirs({ id: 'z' }) })
    expect(shown()).toEqual(['z'])
  })
})
