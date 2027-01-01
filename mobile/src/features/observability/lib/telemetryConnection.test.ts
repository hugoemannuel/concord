import { createCallEventLog } from './callEventLog'
import { createConnectionObserver } from './telemetryConnection'

function setup() {
  let now = 1000
  const log = createCallEventLog(() => now, () => 'c1')
  const observer = createConnectionObserver(log, () => now)
  return { log, observer, at: (t: number) => (now = t) }
}

describe('createConnectionObserver', () => {
  it('tempo para entrar: de "entrando" até a voz conectar, levado uma vez', () => {
    const { observer, at } = setup()
    observer.observe('idle', 'connecting', 'c1')
    at(3500)
    observer.observe('connecting', 'active', 'c1')
    expect(observer.takeConnectMs('c1')).toBe(2500)
    expect(observer.takeConnectMs('c1')).toBeNull()
  })

  it('DM: conta do atender (entrando), não do tocar', () => {
    const { observer, at } = setup()
    observer.observe('idle', 'outgoing', 'c1')
    at(20_000)
    observer.observe('outgoing', 'connecting', 'c1')
    at(21_200)
    observer.observe('connecting', 'active', 'c1')
    expect(observer.takeConnectMs('c1')).toBe(1200)
  })

  it('caiu e voltou: reconectou com o tempo fora', () => {
    const { observer, log, at } = setup()
    observer.observe('connecting', 'active', 'c1')
    at(10_000)
    observer.observe('active', 'reconnecting', 'c1')
    at(14_500)
    observer.observe('reconnecting', 'active', 'c1')
    expect(log.take('c1')).toMatchObject([{ type: 'reconectou', detail: '4,5 s' }])
  })

  it('a mesma fase de novo não muda nada', () => {
    const { observer, log } = setup()
    observer.observe('active', 'active', 'c1')
    expect(log.take('c1')).toEqual([])
    expect(observer.takeConnectMs('c1')).toBeNull()
  })

  // Regressão: trocando de canal, a sessão da chamada antiga levava o tempo para entrar da nova.
  it('o tempo para entrar é só da chamada em que entrou', () => {
    const { observer, at } = setup()
    observer.observe('idle', 'connecting', 'c2')
    at(3000)
    observer.observe('connecting', 'active', 'c2')
    expect(observer.takeConnectMs('c1')).toBeNull()
    expect(observer.takeConnectMs('c2')).toBe(2000)
  })
})
