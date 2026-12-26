import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { takeWsRtt } from '../lib/perf/wsRtt'
import { noteWsAlive, wsAliveAt } from '../lib/wsAlive'
import { HEARTBEAT_EVERY_MS } from '../lib/wsHeartbeat'
import { WsClient } from './ws'
import { FakeSocket, latest, settle } from './ws.test-utils'

// Regressão (31/10/2026): a rede trocou de IP no meio da call e o WS ficou
// meio aberto. Sem erro nem onclose, o app seguiu achando que estava conectado
// por mais de 10 min: não reconectou, a presença ficou offline e a call não
// foi ressincronizada.
describe('WsClient — batimento (ping/pong)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeSocket.instances = []
    vi.stubGlobal('WebSocket', FakeSocket)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const pings = (socket: FakeSocket): number =>
    socket.sent.filter((raw) => JSON.parse(raw).type === 'ping').length
  const pong = (socket: FakeSocket): void =>
    socket.onmessage?.({ data: JSON.stringify({ type: 'pong', payload: null }) })

  const connected = async (): Promise<{
    ws: WsClient
    onLost: ReturnType<typeof vi.fn>
    onEvent: ReturnType<typeof vi.fn>
    socket: FakeSocket
  }> => {
    const onLost = vi.fn()
    const onEvent = vi.fn()
    const ws = new WsClient({ getToken: () => 'tok',
      getConnectUrl: async () => 'ws://srv/ws?ticket=t', getUserId: () => 'eu', onEvent, onLost })
    ws.connect()
    await settle()
    latest().open()
    return { ws, onLost, onEvent, socket: latest() }
  }

  it('manda ping a cada batimento e segue conectado enquanto o pong volta', async () => {
    const { onLost, socket } = await connected()
    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS)
      pong(socket)
    }
    expect(pings(socket)).toBe(10)
    expect(onLost).not.toHaveBeenCalled()
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('conexão meio aberta (o pong parou de vir): conta como queda e reconecta', async () => {
    const { onLost, socket } = await connected()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS)
    pong(socket) // o servidor responde: sabe o que é ping

    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS) // ping sem resposta
    expect(onLost).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS) // passou do prazo

    expect(onLost).toHaveBeenCalledWith({ attempt: 1, planned: false })
    await vi.advanceTimersByTimeAsync(1000)
    expect(FakeSocket.instances).toHaveLength(2)
    // A conexão morta não manda mais nada nem derruba a nova ao fechar atrasada.
    socket.drop(1006)
    expect(onLost).toHaveBeenCalledTimes(1)
  })

  it('servidor antigo (não responde pong): nunca derruba a conexão', async () => {
    const { onLost } = await connected()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS * 20)
    expect(onLost).not.toHaveBeenCalled()
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('qualquer evento do servidor conta como sinal de vida', async () => {
    const { onLost, socket } = await connected()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS)
    pong(socket)
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS)
      socket.onmessage?.({ data: JSON.stringify({ type: 'presence:update', payload: {} }) })
    }
    expect(onLost).not.toHaveBeenCalled()
  })

  it('o pong não chega ao onEvent (não é evento do app)', async () => {
    const { onEvent, socket } = await connected()
    pong(socket)
    expect(onEvent).not.toHaveBeenCalled()
  })

  it('pong ou evento: anota quando o servidor deu sinal de vida', async () => {
    noteWsAlive(0)
    const { socket } = await connected()
    pong(socket)
    expect(wsAliveAt()).toBe(Date.now())
    await vi.advanceTimersByTimeAsync(5000)
    expect(wsAliveAt()).toBe(Date.now() - 5000)
    socket.onmessage?.({ data: JSON.stringify({ type: 'friend:sync', payload: {} }) })
    expect(wsAliveAt()).toBe(Date.now())
  })

  it('o pong anota a ida e volta do ping (telemetria do aparelho)', async () => {
    const { socket } = await connected()
    takeWsRtt()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS)
    await vi.advanceTimersByTimeAsync(80)
    pong(socket)
    expect(takeWsRtt()).toEqual({ medianMs: 80, maxMs: 80 })
  })

  it('disconnect() para o batimento', async () => {
    const { ws, socket } = await connected()
    ws.disconnect()
    await vi.advanceTimersByTimeAsync(HEARTBEAT_EVERY_MS * 3)
    expect(pings(socket)).toBe(0)
  })
})
