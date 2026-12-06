import { trackCallClock, useCallClockStore } from './callClockStore'
import { useCallSessionStore } from './callSessionStore'

describe('callClockStore', () => {
  let t = 1000
  let stop: () => void
  beforeEach(() => {
    useCallSessionStore.getState().reset()
    useCallClockStore.setState({ startedAt: null, callId: null })
    stop = trackCallClock(() => t)
  })
  afterEach(() => stop())

  it('começa quando fica ativa; reconectar não reinicia; acabar zera', () => {
    useCallSessionStore.setState({ phase: 'connecting', callId: 'c1' })
    expect(useCallClockStore.getState().startedAt).toBeNull()
    useCallSessionStore.setState({ phase: 'active' })
    expect(useCallClockStore.getState().startedAt).toBe(1000)
    t = 5000
    useCallSessionStore.setState({ phase: 'reconnecting' })
    useCallSessionStore.setState({ phase: 'active' })
    expect(useCallClockStore.getState().startedAt).toBe(1000)
    useCallSessionStore.getState().reset()
    expect(useCallClockStore.getState().startedAt).toBeNull()
  })

  it('trocar de chamada recomeça', () => {
    useCallSessionStore.setState({ phase: 'active', callId: 'c1' })
    t = 9000
    useCallSessionStore.setState({ phase: 'active', callId: 'c2' })
    expect(useCallClockStore.getState()).toEqual({ startedAt: 9000, callId: 'c2' })
  })
})
