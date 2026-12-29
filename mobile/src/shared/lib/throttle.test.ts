import { createThrottle } from './throttle'

describe('createThrottle', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('o primeiro vai na hora; do resto, só o mais novo de cada intervalo', () => {
    const got: number[] = []
    const t = createThrottle<number>((v) => got.push(v), 80)
    t.push(1)
    t.push(2)
    t.push(3)
    expect(got).toEqual([1])
    jest.advanceTimersByTime(80)
    expect(got).toEqual([1, 3])
    jest.advanceTimersByTime(500)
    expect(got).toEqual([1, 3])
    t.push(4)
    expect(got).toEqual([1, 3, 4])
  })

  it('flush entrega o que falta; cancel esquece', () => {
    const got: number[] = []
    const t = createThrottle<number>((v) => got.push(v), 80)
    t.push(1)
    t.push(2)
    t.flush()
    expect(got).toEqual([1, 2])
    t.push(3)
    t.push(4)
    t.cancel()
    jest.advanceTimersByTime(500)
    expect(got).toEqual([1, 2, 3])
  })
})
