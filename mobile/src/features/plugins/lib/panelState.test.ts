import { LOAD_TIMEOUT_MS, panelReducer, startLoadTimer } from './panelState'

describe('panelReducer', () => {
  it('carregou e falhou', () => {
    const s0 = { attempt: 0, status: 'loading' as const }
    expect(panelReducer(s0, 'loaded').status).toBe('loaded')
    expect(panelReducer(s0, 'timeout').status).toBe('failed')
  })

  it('o timeout não derruba um painel que já carregou', () => {
    expect(panelReducer({ attempt: 0, status: 'loaded' }, 'timeout').status).toBe('loaded')
  })

  it('a página tentou sair: nem carregar nem demorar desfazem, só tentar de novo', () => {
    const left = panelReducer({ attempt: 0, status: 'loading' }, 'left')
    expect(left.status).toBe('left')
    expect(panelReducer(left, 'loaded').status).toBe('left')
    expect(panelReducer(left, 'timeout').status).toBe('left')
    expect(panelReducer(left, 'retry').status).toBe('loading')
  })

  it('tentar de novo volta a carregar e incrementa a key', () => {
    expect(panelReducer({ attempt: 0, status: 'failed' }, 'retry')).toEqual({
      attempt: 1,
      status: 'loading'
    })
  })
})

describe('startLoadTimer', () => {
  afterEach(() => jest.useRealTimers())

  it('dispara só depois de 10000 ms', () => {
    jest.useFakeTimers()
    const cb = jest.fn()
    startLoadTimer(cb)
    jest.advanceTimersByTime(LOAD_TIMEOUT_MS - 1)
    expect(cb).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('cancelar impede o disparo', () => {
    jest.useFakeTimers()
    const cb = jest.fn()
    startLoadTimer(cb)()
    jest.advanceTimersByTime(LOAD_TIMEOUT_MS)
    expect(cb).not.toHaveBeenCalled()
  })
})
