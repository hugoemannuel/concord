import { setErrorSink } from './errorSink'
import { createListeners } from './listeners'

afterEach(() => setErrorSink(null))

describe('createListeners', () => {
  it('um ouvinte que lança não cala os outros, e o erro vai para o relatório', () => {
    const sink = jest.fn()
    setErrorSink(sink)
    const boom = new Error('quebrou')
    const after = jest.fn()
    const list = createListeners<[string]>()
    list.add(() => {
      throw boom
    })
    list.add(after)
    expect(() => list.emit('oi')).not.toThrow()
    expect(after).toHaveBeenCalledWith('oi')
    expect(sink).toHaveBeenCalledWith(boom, 'evento')
  })

  it('quem se desliga para de receber', () => {
    const listener = jest.fn()
    const list = createListeners()
    const off = list.add(listener)
    list.emit()
    off()
    list.emit()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
