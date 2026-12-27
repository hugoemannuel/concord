import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const lockState = vi.hoisted(() => ({ canLock: true }))
const joinRequests = [{ id: 'u1', username: 'ana', display_name: 'Ana' }]
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) =>
    select({ joinRequests, respondJoinRequest: vi.fn() })
}))
vi.mock('../hooks/useCanLockCall', () => ({
  useCanLockCall: () => lockState.canLock
}))
import { JoinRequestsStack } from './JoinRequestsStack'

describe('JoinRequestsStack', () => {
  it('em tela estreita ocupa de margem a margem (não sai pela esquerda)', () => {
    lockState.canLock = true
    const html = renderToStaticMarkup(<JoinRequestsStack />)
    expect(html).toContain('inset-x-4')
    expect(html).toContain('sm:left-auto')
  })

  it('sem largura total fixa na base', () => {
    lockState.canLock = true
    expect(renderToStaticMarkup(<JoinRequestsStack />)).not.toMatch(/[\s"]w-full/)
  })

  it('não renderiza pedidos para quem não pode trancar a sala', () => {
    lockState.canLock = false
    expect(renderToStaticMarkup(<JoinRequestsStack />)).toBe('')
  })
})
