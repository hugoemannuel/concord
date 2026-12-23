import { routeScreenPeers, SCREEN_RTC_CONFIG } from './screenPeerRouting'

describe('conexão do som da tela na fábrica dela', () => {
  const log: string[] = []
  class FakePeer {
    constructor(readonly config?: unknown) {
      log.push('criou')
      if ((config as { fail?: boolean } | undefined)?.fail) throw new Error('sem conexão')
    }
  }
  const scope = { RTCPeerConnection: FakePeer as unknown as typeof RTCPeerConnection }
  const useScreenFactory = (on: boolean): void => void log.push(on ? 'tela' : 'chamada')

  beforeEach(() => {
    log.length = 0
    scope.RTCPeerConnection = FakePeer as unknown as typeof RTCPeerConnection
    routeScreenPeers(useScreenFactory, scope)
  })

  it('as conexões da chamada não passam pela troca de fábrica', () => {
    const peer = new scope.RTCPeerConnection({ iceServers: [] })
    expect(log).toEqual(['criou'])
    expect(peer).toBeInstanceOf(FakePeer)
  })

  it('a do som da tela nasce na fábrica dela e a troca volta logo depois', () => {
    const peer = new scope.RTCPeerConnection(SCREEN_RTC_CONFIG)
    expect(log).toEqual(['tela', 'criou', 'chamada'])
    expect(peer).toBeInstanceOf(scope.RTCPeerConnection)
  })

  it('falhou ao criar: a fábrica da chamada volta mesmo assim', () => {
    expect(() => new scope.RTCPeerConnection({ ...SCREEN_RTC_CONFIG, fail: true } as RTCConfiguration)).toThrow('sem conexão')
    expect(log).toEqual(['tela', 'criou', 'chamada'])
  })

  it('ligar de novo não empilha outra camada', () => {
    const routed = scope.RTCPeerConnection
    routeScreenPeers(useScreenFactory, scope)
    expect(scope.RTCPeerConnection).toBe(routed)
  })
})
