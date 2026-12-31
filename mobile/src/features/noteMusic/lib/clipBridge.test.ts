import { CHUNK, CUT_MS, createClipBridge, OPEN_MS, READY_MS } from './clipBridge'

const say = (reply: object): string => JSON.stringify(reply)
const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

describe('clipBridge', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  function setup() {
    const scripts: string[] = []
    return { scripts, bridge: createClipBridge((s) => scripts.push(s)) }
  }

  it('espera a página ficar pronta, manda em pedaços e recebe o nome', async () => {
    const { bridge, scripts } = setup()
    const title = bridge.open('A'.repeat(CHUNK + 4))
    await flush()
    expect(scripts).toEqual([])
    bridge.receive(say({ type: 'ready' }))
    await flush()
    expect(scripts.map((s) => s.length > CHUNK)).toEqual([true, false, false])
    expect(scripts[1]).toBe('noteClip.push("AAAA",false);true;')
    expect(scripts[0].endsWith(',true);true;')).toBe(true)
    bridge.receive(say({ type: 'opened', title: 'Uma' }))
    await expect(title).resolves.toBe('Uma')
  })

  it('corta e devolve só o trecho', async () => {
    const { bridge, scripts } = setup()
    const clip = bridge.cut({ startMs: 1000, lengthMs: 2000 }, 9000)
    expect(scripts).toEqual(['noteClip.cut({"startMs":1000,"lengthMs":2000},9000);true;'])
    bridge.receive('lixo')
    bridge.receive(say({ type: 'opened', title: null }))
    bridge.receive(say({ type: 'clip', base64: 'AQL/', mimeType: 'audio/webm', durationMs: 2000 }))
    await expect(clip).resolves.toEqual({ base64: 'AQL/', mimeType: 'audio/webm', durationMs: 2000 })
  })

  it('a página que falha, demora ou fecha vira erro', async () => {
    const { bridge } = setup()
    const failed = expect(bridge.cut({ startMs: 0, lengthMs: 1 }, 1)).rejects.toThrow('não conseguiu')
    bridge.receive(say({ type: 'failed' }))
    await failed
    const slow = expect(bridge.cut({ startMs: 0, lengthMs: 1 }, 1)).rejects.toThrow('demorou')
    jest.advanceTimersByTime(CUT_MS)
    await slow
    const closed = expect(bridge.cut({ startMs: 0, lengthMs: 1 }, 1)).rejects.toThrow('fechou')
    bridge.dispose()
    await closed
  })

  it('página que morreu: o próximo pedido espera a nova', async () => {
    const { bridge, scripts } = setup()
    bridge.receive(say({ type: 'ready' }))
    const first = expect(bridge.open('AAAA')).rejects.toThrow('morreu')
    await flush()
    bridge.restart()
    await first
    scripts.length = 0
    const never = expect(bridge.open('AAAA')).rejects.toThrow('demorou')
    await flush()
    expect(scripts).toEqual([])
    jest.advanceTimersByTime(READY_MS)
    await never
    bridge.receive(say({ type: 'ready' }))
    const stuck = expect(bridge.open('AAAA')).rejects.toThrow('demorou')
    await flush()
    jest.advanceTimersByTime(OPEN_MS)
    await stuck
  })
})
