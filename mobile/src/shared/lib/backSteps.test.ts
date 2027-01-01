import { createBackSteps } from './backSteps'

describe('createBackSteps', () => {
  it('sem ninguém segurando, a tela sai', () => {
    expect(createBackSteps().run()).toBe(false)
  })

  it('quem entrou por último responde primeiro, e quem resolve encerra', () => {
    const steps = createBackSteps()
    const first = jest.fn(() => true)
    const last = jest.fn(() => true)
    steps.add(first)
    steps.add(last)
    expect(steps.run()).toBe(true)
    expect(last).toHaveBeenCalled()
    expect(first).not.toHaveBeenCalled()
  })

  it('quem não tem o que segurar passa a vez, e quem saiu não conta', () => {
    const steps = createBackSteps()
    const leave = steps.add(() => true)
    steps.add(() => false)
    expect(steps.run()).toBe(true)
    leave()
    expect(steps.run()).toBe(false)
  })
})
