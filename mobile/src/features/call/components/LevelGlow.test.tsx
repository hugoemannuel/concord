import { act, render, screen } from '@testing-library/react-native'
import { LevelGlow } from './LevelGlow'

let mockListener: (event: { type: string; payload: unknown }) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (listener: typeof mockListener) => {
    mockListener = listener
    return () => {}
  }
}))

const up = (user_id: string, level: number) => act(async () => mockListener({ type: 'level:up', payload: { user_id, level } }))
const glow = () => screen.queryByTestId('level-glow')

it('brilha quando a pessoa sobe do nível 60 em diante, e apaga', async () => {
  jest.useFakeTimers()
  await render(<LevelGlow userId="u1" />)
  await up('u2', 80)
  await up('u1', 59)
  expect(glow()).toBeNull()
  await up('u1', 60)
  expect(glow()).toBeTruthy()
  await act(async () => jest.advanceTimersByTime(5000))
  expect(glow()).toBeNull()
  jest.useRealTimers()
})
