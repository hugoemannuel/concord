import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_SEND_MS, MINUTE_MS, SEND_EVERY_MS, UsageCounter, type UsageReport } from './usageCounter'

const sent: UsageReport[] = []
let fail: unknown = null
const send = vi.fn(async (report: UsageReport) => {
  if (fail) throw fail
  sent.push(report)
})
const counter = (): UsageCounter =>
  new UsageCounter({ now: Date.now, send, context: async () => ({ platform: 'windows', app_version: '0.8.0' }) })

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-26T12:00:00Z') })
  sent.length = 0
  fail = null
  send.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('UsageCounter', () => {
  it('junta tudo num envio só: a contagem por função e os minutos de uso', async () => {
    const c = counter()
    c.count('camera')
    c.count('camera')
    c.count('ver_perfil')
    c.touch()
    c.touch() // o mesmo minuto conta uma vez
    vi.setSystemTime(Date.now() + MINUTE_MS)
    c.touch()
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    expect(sent).toEqual([
      { platform: 'windows', app_version: '0.8.0', minutes: 2, age_s: FIRST_SEND_MS / 1000, uses: { camera: 2, ver_perfil: 1 } }
    ])
  })

  it('parado não manda nada, e depois do primeiro espera mais entre um e outro', async () => {
    const c = counter()
    await vi.advanceTimersByTimeAsync(SEND_EVERY_MS)
    expect(send).not.toHaveBeenCalled()
    c.touch()
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    c.count('camera')
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    expect(sent).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(SEND_EVERY_MS)
    expect(sent).toHaveLength(2)
  })

  it('sem rede: guarda, soma e diz há quanto tempo foi o uso', async () => {
    const c = counter()
    fail = new TypeError('Failed to fetch')
    c.count('camera')
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    fail = null
    await vi.advanceTimersByTimeAsync(SEND_EVERY_MS)
    expect(sent).toEqual([expect.objectContaining({ uses: { camera: 1 }, age_s: (FIRST_SEND_MS + SEND_EVERY_MS) / 1000 })])
  })

  it('recusado pelo servidor: descarta em vez de tentar para sempre', async () => {
    const c = counter()
    fail = Object.assign(new Error('invalid'), { status: 400 })
    c.count('camera')
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    fail = null
    await vi.advanceTimersByTimeAsync(SEND_EVERY_MS)
    expect(sent).toEqual([])
  })

  it('manda na hora quando a janela some, uma vez', async () => {
    const c = counter()
    c.touch()
    void c.flush()
    await c.flush()
    expect(sent).toHaveLength(1)
  })

  it('saiu da conta: o que faltava mandar não vai para a conta seguinte', async () => {
    const c = counter()
    c.count('camera')
    c.stop()
    c.count('camera')
    await vi.advanceTimersByTimeAsync(SEND_EVERY_MS)
    expect(send).not.toHaveBeenCalled()
  })

  it('sem plataforma conhecida, não manda', async () => {
    const c = new UsageCounter({ now: Date.now, send, context: async () => null })
    c.count('camera')
    await vi.advanceTimersByTimeAsync(FIRST_SEND_MS)
    expect(send).not.toHaveBeenCalled()
  })
})
