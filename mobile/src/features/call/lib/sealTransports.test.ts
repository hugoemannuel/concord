import type { Room as RoomType } from 'livekit-client'
import { sealTransports } from './sealTransports'

// Aqui vale o livekit-client de verdade (o jest.setup troca por um falso): a correção mexe num campo interno dele, e
// este teste avisa se uma versão nova mudar.
const { Room } = jest.requireActual('livekit-client') as { Room: typeof RoomType }

interface FakePc {
  closed: boolean
  remoteDescription: { type: string; sdp: string } | null
}
const opened: FakePc[] = []

class FakePeerConnection implements FakePc {
  closed = false
  remoteDescription: FakePc['remoteDescription'] = null
  signalingState = 'stable'
  connectionState = 'new'
  iceConnectionState = 'new'
  constructor() {
    opened.push(this)
  }
  getSenders = (): unknown[] => []
  getTransceivers = (): unknown[] => []
  close(): void {
    this.closed = true
    this.signalingState = 'closed'
  }
  /** Como o nativo: responde depois, e a chamada pode acabar nesse meio-tempo. */
  async setRemoteDescription(description: { type: string; sdp: string }): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 5))
    this.remoteDescription = description
  }
  async addIceCandidate(): Promise<void> {
    if (!this.remoteDescription) throw new Error('The remote description was null')
  }
}

interface Transport {
  setRemoteDescription: (sd: { type: string; sdp: string }, offerId: number) => Promise<boolean>
  addIceCandidate: (candidate: object) => Promise<void>
  close: () => void
}

const candidate = { candidate: 'candidate:1 1 udp 1 1.1.1.1 1 typ host', sdpMid: '0' }
const offer = { type: 'offer', sdp: 'v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\ns=-\r\nt=0 0\r\n' }

/** Abre as conexões de uma sala como o SDK faz ao entrar (o `configure` do motor). */
async function openTransport(seal: boolean): Promise<Transport> {
  const room = new Room()
  if (seal) expect(sealTransports(room as never)).toBe(true)
  const engine = (room as unknown as { engine: { configure: () => Promise<void>; pcManager: { publisher: Transport } } }).engine
  await engine.configure()
  return engine.pcManager.publisher
}

/** A chamada acaba com a descrição do servidor sendo aplicada e candidatos na fila. */
async function hangUpMidway(transport: Transport): Promise<void> {
  await transport.addIceCandidate(candidate)
  await transport.addIceCandidate(candidate)
  const applying = transport.setRemoteDescription(offer, 1).catch(() => false)
  await Promise.resolve()
  transport.close()
  await applying
  await transport.addIceCandidate(candidate)
  // A resposta atrasada também não acorda ninguém.
  expect(await transport.setRemoteDescription({ ...offer, type: 'answer' }, 1)).toBe(false)
  await new Promise((resolve) => setTimeout(resolve, 5))
}

const globals = globalThis as unknown as { RTCPeerConnection?: unknown; window?: { RTCPeerConnection?: unknown } }

describe('sealTransports', () => {
  const orphans: unknown[] = []
  const collect = (reason: unknown): void => void orphans.push(reason)
  beforeEach(() => {
    opened.length = 0
    orphans.length = 0
    globals.RTCPeerConnection = FakePeerConnection
    process.on('unhandledRejection', collect)
  })
  afterEach(() => {
    delete globals.RTCPeerConnection
    process.off('unhandledRejection', collect)
  })

  it('sem o selo, o SDK reabre a conexão com o que chega depois (se este teste falhar, o selo não é mais preciso)', async () => {
    const transport = await openTransport(false)
    transport.close()
    await transport.addIceCandidate(candidate)
    expect(opened).toHaveLength(2)
    expect(opened.at(-1)?.closed).toBe(false)
  })

  // Regressão ("The remote description was null", 76 vezes em 8 pessoas): sair no meio da entrada deixava uma conexão
  // nativa nova, aberta e sem dono.
  it('sair no meio da entrada não reabre conexão nem deixa erro sem dono', async () => {
    await hangUpMidway(await openTransport(true))
    expect(opened).toHaveLength(1)
    expect(opened[0].closed).toBe(true)
    expect(orphans).toEqual([])
  })

  it('com a chamada no ar, os candidatos seguem para a conexão', async () => {
    const transport = await openTransport(true)
    await transport.setRemoteDescription(offer, 1)
    await expect(transport.addIceCandidate(candidate)).resolves.toBeUndefined()
    expect(opened).toHaveLength(1)
  })

  it('sem motor (versão do SDK diferente) não quebra e avisa que não aplicou', () => {
    expect(sealTransports({})).toBe(false)
  })
})
