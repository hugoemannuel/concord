import { createRailAutoScroll, edgeStep } from './railAutoScroll'

describe('arrastar até a ponta do trilho', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('rola só perto das pontas', () => {
    expect([edgeStep(10, 600), edgeStep(300, 600), edgeStep(590, 600), edgeStep(10, 0)]).toEqual([-8, 0, 8, 0])
  })

  it('rola enquanto o dedo fica na ponta, até o fim da lista, e para ao sair', () => {
    const view = { offset: 0, max: 20, height: 600 }
    const onScrolled = jest.fn()
    const auto = createRailAutoScroll({ viewport: () => view, scrollTo: (y) => (view.offset = y), onScrolled })
    auto.follow(590)
    jest.advanceTimersByTime(160)
    expect(view.offset).toBe(20)
    expect(onScrolled.mock.calls).toEqual([[8], [8], [4]])
    auto.follow(20)
    jest.advanceTimersByTime(16)
    auto.follow(300)
    jest.advanceTimersByTime(160)
    expect(view.offset).toBe(12)
  })
})
