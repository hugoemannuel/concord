import { createTicker } from './festiveTicker'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('relógio dos enfeites que passam de vez em quando', () => {
  it('dispara depois da primeira espera e remarca sozinho com a espera seguinte', () => {
    const delays = [1000, 5000, 3000]
    const onTick = jest.fn()
    const ticker = createTicker({ nextDelay: (first) => (first ? delays[0] : delays[onTick.mock.calls.length]), onTick })
    ticker.start()
    jest.advanceTimersByTime(999)
    expect(onTick).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(4999)
    expect(onTick).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(2)
    ticker.stop()
  })

  it('parar cancela o que estava marcado, e começar de novo volta à primeira espera', () => {
    const onTick = jest.fn()
    const nextDelay = jest.fn((first: boolean) => (first ? 1000 : 9000))
    const ticker = createTicker({ nextDelay, onTick })
    ticker.start()
    ticker.stop()
    jest.advanceTimersByTime(20000)
    expect(onTick).not.toHaveBeenCalled()
    ticker.start()
    expect(nextDelay).toHaveBeenLastCalledWith(true)
    jest.advanceTimersByTime(1000)
    expect(onTick).toHaveBeenCalledTimes(1)
    ticker.stop()
  })

  it('começar duas vezes não duplica os disparos', () => {
    const onTick = jest.fn()
    const ticker = createTicker({ nextDelay: () => 1000, onTick })
    ticker.start()
    ticker.start()
    jest.advanceTimersByTime(1000)
    expect(onTick).toHaveBeenCalledTimes(1)
    ticker.stop()
  })

  it('um disparo que lança erro não para o relógio', () => {
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
    const onTick = jest.fn(() => {
      throw new Error('quebrou')
    })
    const ticker = createTicker({ nextDelay: () => 1000, onTick })
    ticker.start()
    jest.advanceTimersByTime(3000)
    expect(onTick).toHaveBeenCalledTimes(3)
    expect(logged).toHaveBeenCalledTimes(3)
    logged.mockRestore()
    ticker.stop()
  })
})
