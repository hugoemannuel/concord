type PeerScope = { RTCPeerConnection: typeof RTCPeerConnection }

const MARK = 'salinhaScreenAudio'

/** Configuração da conexão que leva o som da tela: a marca chega ao `new RTCPeerConnection` pelo livekit-client. */
export const SCREEN_RTC_CONFIG = { [MARK]: true } as unknown as RTCConfiguration

const routed = new WeakSet<object>()

/**
 * Faz as conexões marcadas com SCREEN_RTC_CONFIG nascerem na fábrica do som da tela (docs/adr/0122). Quem cria a
 * conexão é o livekit-client, então a troca fica no construtor global, como o próprio SDK do LiveKit faz com o SCTP.
 * O construtor é síncrono: nenhuma conexão da chamada nasce no meio da troca.
 */
export function routeScreenPeers(useScreenFactory: (on: boolean) => void, scope: PeerScope = globalThis as unknown as PeerScope): void {
  const Peer = scope.RTCPeerConnection
  if (routed.has(Peer)) return
  class RoutedPeer extends Peer {
    constructor(config?: RTCConfiguration) {
      const screen = Boolean(config && MARK in config)
      if (screen) useScreenFactory(true)
      try {
        super(config)
      } finally {
        if (screen) useScreenFactory(false)
      }
    }
  }
  routed.add(RoutedPeer)
  scope.RTCPeerConnection = RoutedPeer
}
