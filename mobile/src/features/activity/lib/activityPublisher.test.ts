import { createActivityPublisher, PUBLISH_GAP_MS } from './activityPublisher'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

function setup() {
  let current: Record<string, unknown> | null = null
  const send = jest.fn()
  const publisher = createActivityPublisher({ kind: 'game', build: () => current, send })
  return { send, publisher, show: (name: string | null) => ((current = name ? { name } : null), publisher.publish()) }
}

describe('publicar a atividade', () => {
  it('sem ter mostrado nada, não manda limpar', () => {
    const { send, show, publisher } = setup()
    show(null)
    publisher.clear()
    expect(send).not.toHaveBeenCalled()
  })

  it('manda e limpa uma vez só', () => {
    const { send, show } = setup()
    show('A')
    show(null)
    show(null)
    expect(send.mock.calls).toEqual([['activity:set', { name: 'A' }], ['activity:clear', { kind: 'game' }]])
  })

  // O servidor ignora a segunda troca do mesmo segundo: sem a espera, a última faixa se perdia.
  it('trocas seguidas: a última sai depois do intervalo do servidor', () => {
    const { send, show } = setup()
    show('A')
    show('B')
    show('C')
    expect(send).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(PUBLISH_GAP_MS)
    expect(send.mock.calls.slice(1)).toEqual([['activity:set', { name: 'C' }]])
  })

  it('parar enquanto espera limpa na hora e não manda mais nada', () => {
    const { send, show, publisher } = setup()
    show('A')
    show('B')
    publisher.clear()
    jest.advanceTimersByTime(PUBLISH_GAP_MS * 3)
    expect(send.mock.calls.map(([type]) => type)).toEqual(['activity:set', 'activity:clear'])
  })
})
