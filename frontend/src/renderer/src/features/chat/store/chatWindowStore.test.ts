import { beforeEach, describe, expect, it } from 'vitest'
import { useChatWindowStore } from './chatWindowStore'

beforeEach(() => {
  useChatWindowStore.getState().reset()
})

describe('chatWindowStore', () => {
  it('começa conectado ao presente, sem perdidas e época 0', () => {
    const s = useChatWindowStore.getState()
    expect(s.isDetached('channel:1')).toBe(false)
    expect(s.missedByRoom['channel:1'] ?? 0).toBe(0)
    expect(s.epochOf('channel:1')).toBe(0)
  })

  it('conta mensagens ao vivo só enquanto a sala está desconectada e zera ao reconectar', () => {
    const s = useChatWindowStore.getState()
    s.noteLiveMessage('channel:1')
    expect(useChatWindowStore.getState().missedByRoom['channel:1'] ?? 0).toBe(0)

    s.setDetached('channel:1', true)
    s.noteLiveMessage('channel:1')
    s.noteLiveMessage('channel:1')
    expect(useChatWindowStore.getState().isDetached('channel:1')).toBe(true)
    expect(useChatWindowStore.getState().missedByRoom['channel:1']).toBe(2)

    s.setDetached('channel:1', false)
    expect(useChatWindowStore.getState().isDetached('channel:1')).toBe(false)
    expect(useChatWindowStore.getState().missedByRoom['channel:1'] ?? 0).toBe(0)
  })

  it('clearRoom limpa estado da sala e incrementa a época para descartar requisições antigas', () => {
    const s = useChatWindowStore.getState()
    const e1 = s.bumpEpoch('channel:1')
    expect(e1).toBe(1)
    s.setDetached('channel:1', true)
    s.noteLiveMessage('channel:1')

    s.clearRoom('channel:1')
    const after = useChatWindowStore.getState()
    expect(after.isDetached('channel:1')).toBe(false)
    expect(after.missedByRoom['channel:1'] ?? 0).toBe(0)
    expect(after.epochOf('channel:1')).toBeGreaterThan(e1)
  })
})
