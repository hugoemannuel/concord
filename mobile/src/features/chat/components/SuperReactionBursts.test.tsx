import { act, render, screen } from '@testing-library/react-native'
import { burstVisible } from '../lib/superBurst'
import { useSuperBurstStore } from '../store/superBurstStore'
import { SuperReactionBursts } from './SuperReactionBursts'

beforeEach(() => {
  jest.useFakeTimers()
  useSuperBurstStore.setState({ bursts: [] })
})
afterEach(() => jest.useRealTimers())

describe('SuperReactionBursts', () => {
  it('sai de cena sozinha, mesmo se o chip nunca disser onde está', async () => {
    await render(<SuperReactionBursts />)
    await act(async () => useSuperBurstStore.getState().play('m1', '🔥'))
    expect(screen.queryByText('🔥', { includeHiddenElements: true })).toBeNull()
    await act(async () => jest.advanceTimersByTime(1600))
    expect(useSuperBurstStore.getState().bursts).toEqual([])
  })

  it('com o chip à vista, desenha o emoji grande e os pedaços', async () => {
    await render(<SuperReactionBursts />)
    await act(async () => useSuperBurstStore.getState().play('m1', '🔥'))
    const { id } = useSuperBurstStore.getState().bursts[0]
    await act(async () => useSuperBurstStore.getState().place(id, { x: 0, y: 0 }))
    expect(screen.getAllByText('🔥', { includeHiddenElements: true })).toHaveLength(11)
  })

  it('chip rolado para fora da área do chat não anima', () => {
    const area = { x: 0, y: 50, width: 360, height: 500 }
    expect(burstVisible({ x: 20, y: 100 }, area)).toBe(true)
    expect(burstVisible({ x: 20, y: 20 }, area)).toBe(false)
  })
})
