import { act, renderHook } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import type { Message } from '../api/messages'
import { DIRECT_CHAT_PERMISSIONS } from '../lib/chatPermissions'
import type { MessageActions } from './useMessageActions'
import { suppressEmbeds } from '../../linkpreview/api/linkPreviews'
import { JUMP_HIGHLIGHT_MS, JUMP_NOT_FOUND, REMOVE_EMBEDS_FAILED, useMessageRowActions } from './useMessageRowActions'

jest.mock('../../linkpreview/api/linkPreviews', () => ({ suppressEmbeds: jest.fn() }))
const room = { kind: 'channel' as const, id: 'c1' }

const msg = (id: string): Message => ({ id, author_id: 'u', content: id, created_at: '2026-12-01T10:00:00Z' })
const messages = [msg('m3'), msg('m2'), msg('m1')]
const actions = { menuFor: null, replyTo: null, editing: null, openMenu: jest.fn(), openPicker: jest.fn(), toggleReaction: jest.fn() } as unknown as MessageActions

beforeEach(() => {
  jest.useFakeTimers()
  useToastStore.setState({ current: null })
})
afterEach(() => jest.useRealTimers())

describe('useMessageRowActions', () => {
  it('ir para a original: rola até ela e destaca por um tempo', async () => {
    const scrollToIndex = jest.fn()
    const listRef = { current: { scrollToIndex } as never }
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef, room, patchMessage: jest.fn() }))
    await act(async () => result.current.jumpTo('m1'))
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 2, viewPosition: 0.5, animated: true })
    expect(result.current.highlightedId).toBe('m1')
    await act(async () => jest.advanceTimersByTime(JUMP_HIGHLIGHT_MS))
    expect(result.current.highlightedId).toBeNull()
  })

  it('original fora da lista carregada: avisa como o desktop', async () => {
    const listRef = { current: null }
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef, room, patchMessage: jest.fn() }))
    await act(async () => result.current.jumpTo('antiga'))
    expect(useToastStore.getState().current?.text).toBe(JUMP_NOT_FOUND)
  })

  it('não carregada: busca o trecho em volta e, quando ele entra na lista, vai direto até ela', async () => {
    const scrollToIndex = jest.fn()
    const listRef = { current: { scrollToIndex } as never }
    const showAround = jest.fn().mockResolvedValue(true)
    const base = { actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef, room, patchMessage: jest.fn(), showAround }
    const { result, rerender } = await renderHook((p: { messages: Message[] }) => useMessageRowActions({ ...base, ...p }), { initialProps: { messages } })
    await act(async () => result.current.jumpTo('antiga'))
    expect(showAround).toHaveBeenCalledWith('antiga')
    expect(scrollToIndex).not.toHaveBeenCalled()
    await rerender({ messages: [msg('x'), msg('antiga')] })
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, viewPosition: 0.5, animated: false })
    expect(result.current.highlightedId).toBe('antiga')
  })

  it('chegar mensagem não troca o que as linhas recebem (a lista não redesenha inteira)', async () => {
    const base = { actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef: { current: null }, room, patchMessage: jest.fn() }
    base.patchMessage = jest.fn()
    const { result, rerender } = await renderHook((p: { messages: Message[] }) => useMessageRowActions({ ...base, ...p }), { initialProps: { messages } })
    const before = result.current
    await rerender({ messages: [msg('m4'), ...messages] })
    expect(result.current).toBe(before)
    expect(result.current.findMessage('m4')?.id).toBe('m4')
  })

  it('a mensagem com o menu aberto fica em destaque; findMessage acha pelo id', async () => {
    const listRef = { current: null }
    const open = { ...actions, menuFor: msg('m2') } as MessageActions
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions: open, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef, room, patchMessage: jest.fn() }))
    expect(result.current.highlightedId).toBe('m2')
    expect(result.current.findMessage('m3')?.id).toBe('m3')
  })

  it('tirar as prévias: aplica na hora; falhou, avisa', async () => {
    const patchMessage = jest.fn()
    jest.mocked(suppressEmbeds).mockResolvedValueOnce({ ...msg('m1'), embeds_suppressed: true }).mockRejectedValueOnce(new Error('x'))
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef: { current: null }, room, patchMessage }))
    await act(async () => result.current.removeEmbeds(msg('m1')))
    expect(suppressEmbeds).toHaveBeenCalledWith(room, 'm1')
    expect(patchMessage.mock.calls[0][1](msg('m1')).embeds_suppressed).toBe(true)
    await act(async () => result.current.removeEmbeds(msg('m1')))
    expect(useToastStore.getState().current?.text).toBe(REMOVE_EMBEDS_FAILED)
  })
})
