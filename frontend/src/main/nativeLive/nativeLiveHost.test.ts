import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import { join } from 'path'
import { PassThrough } from 'stream'
import { pathToFileURL } from 'url'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '' }, ipcMain: {} }))

import type { NativeLiveEvent } from '../../shared/nativeLive'
import { mainErrors } from '../errorReport/mainErrors'
import { probeEncoders } from './liveCapabilities'
import type { LiveChild } from './liveProcess'
import { toNativeSource } from './liveSource'
import { NativeLiveHost, type NativeLiveHostDeps } from './nativeLiveHost'

// O host conversando com o helper falso (fakeHelper.mjs), que fala o protocolo:
// dentro do teste, e uma vez como processo de verdade, pelo pipe.

const HELPER = join(__dirname, 'fakeHelper.mjs')
const spawnFake = (args: string[] = []): ReturnType<typeof spawn> =>
  spawn(process.execPath, [HELPER, ...args], { stdio: ['pipe', 'pipe', 'inherit'] })
/** Abrir um processo demora com o computador ocupado. */
const PROCESS_TIMEOUT_MS = 30_000

const { speak } = await import(/* @vite-ignore */ pathToFileURL(HELPER).href)

class FakeChild extends EventEmitter implements LiveChild {
  stdin = new PassThrough()
  stdout = new PassThrough()
  private code: number | null = null

  constructor() {
    super()
    speak({ input: this.stdin, output: this.stdout, exit: (code: number) => this.exit(code) })
  }
  kill(): boolean {
    this.exit(1)
    return true
  }
  private exit(code: number): void {
    if (this.code !== null) return
    this.code = code
    // Como num processo: o que já foi escrito chega antes do fim.
    setTimeout(() => this.emit('close', code, null), 5)
  }
}

const QUALITY = { width: 3840, height: 2160, fps: 60, maxBitrate: 25_000_000 }
const request = (token: string, over: object = {}): object => ({
  url: 'wss://salinha.example',
  token,
  quality: QUALITY,
  simulcast: false,
  audio: true,
  codec: 'h265',
  preview: true,
  ...over
})

const hosts: NativeLiveHost[] = []
afterEach(() => {
  hosts.splice(0).forEach((host) => host.stop())
  mainErrors.take()
})

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup(over: Partial<NativeLiveHostDeps> = {}) {
  const events: NativeLiveEvent[] = []
  const picker = {
    pick: vi.fn(async (): Promise<string | null> => 'window:42:0'),
    prefer: vi.fn(),
    warnWindowHidden: vi.fn(),
    warnNoWindowSound: vi.fn()
  }
  const log: string[] = []
  const host = new NativeLiveHost({
    spawnLive: () => new FakeChild(),
    helperPath: () => HELPER,
    picksInApp: true,
    picker,
    resolveSource: async (id) => {
      const source = toNativeSource(id, null)
      return source && { id, source }
    },
    isOwnServer: (url) => url === 'wss://salinha.example',
    appPid: 777,
    logPath: () => 'native-live.log',
    send: (event) => events.push(event),
    log: (message) => log.push(message),
    ...over
  })
  hosts.push(host)
  const seen = (name: string): NativeLiveEvent | undefined => events.find((e) => e.event === name)
  const until = (name: string): Promise<NativeLiveEvent> =>
    vi.waitFor(() => {
      const event = seen(name)
      if (!event) throw new Error(`esperava ${name}, veio ${JSON.stringify(events)}`)
      return event
    }, PROCESS_TIMEOUT_MS)
  return { host, picker, events, log, until }
}

const echo = (event: NativeLiveEvent): Record<string, unknown> =>
  (event as { stats: Record<string, unknown>[] }).stats[0]

describe('NativeLiveHost', () => {
  it(
    'ponta a ponta com um processo: publica, troca de degrau e sai ao parar',
    { timeout: PROCESS_TIMEOUT_MS },
    async () => {
      const helper = spawnFake()
      const gone = new Promise((resolve) => helper.on('exit', resolve))
      const { host, events, until } = setup({ spawnLive: () => helper })
      await host.pick()
      expect(await host.start(request('ok'))).toBe(true)
      await until('stats')
      events.length = 0
      host.setQuality({ ...QUALITY, fps: 30 })
      expect(echo(await until('stats'))).toMatchObject({ quality: { fps: 30 } })
      host.stop()
      expect(await gone).toBe(0)
      expect(events.some((event) => event.event === 'ended')).toBe(false)
    }
  )

  it('a fonte vem da escolha guardada no main, não do pedido do renderer', async () => {
    const { host, until, log } = setup()
    expect(await host.pick()).toEqual({ status: 'picked', kind: 'window' })
    const forged = { source: { kind: 'screen', index: 0 }, appPid: 1, border: true }
    expect(await host.start(request('ok', forged))).toBe(true)
    expect(await until('published')).toEqual({ event: 'published', codec: 'h265', audio: true })
    expect(echo(await until('stats'))).toMatchObject({
      source: { kind: 'window', hwnd: 42 },
      quality: QUALITY,
      codec: 'h265',
      border: false,
      appPid: 777
    })
    host.setPreview(true)
    expect(await until('preview')).toMatchObject({ jpeg: 'QUJD' })
    // O token e a imagem não ficam no log.
    expect(log.join('\n')).not.toMatch(/QUJD|"stats"/)
  })

  it('sem escolha, com a escolha já usada ou para outro servidor: não começa', async () => {
    const { host, picker } = setup()
    expect(await host.start(request('ok'))).toBe(false)
    await host.pick()
    expect(await host.start(request('ok', { url: 'wss://mau.example' }))).toBe(false)
    expect(await host.start(request('ok'))).toBe(true)
    expect(await host.start(request('ok'))).toBe(false)

    picker.pick.mockResolvedValueOnce(null)
    expect(await host.pick()).toEqual({ status: 'cancelled' })
    const gone = setup({ resolveSource: async () => null })
    expect(await gone.host.pick()).toEqual({ status: 'missing' })
    expect(await gone.host.start(request('ok'))).toBe(false)
  })

  it('a sala trocou: a mesma live recomeça com a mesma fonte, sem o fim da anterior', async () => {
    const { host, events, until } = setup()
    expect(await host.start(request('ok', { resume: true }))).toBe(false)
    await host.pick()
    await host.start(request('ok'))
    await until('stats')
    events.length = 0
    expect(await host.start(request('ok', { resume: true }))).toBe(true)
    expect(echo(await until('stats'))).toMatchObject({ source: { kind: 'window', hwnd: 42 } })
    expect(events.some((e) => e.event === 'ended')).toBe(false)
  })

  it('trocar a janela: o seletor não toca na live no ar; escolheu, ela segue com a nova', async () => {
    const { host, picker, events, until } = setup()
    await host.pick()
    await host.start(request('ok'))
    await until('stats')
    events.length = 0
    picker.pick.mockResolvedValueOnce(null)
    expect(await host.pick()).toEqual({ status: 'cancelled' })
    // Desistiu: a mesma live ainda responde.
    host.setQuality({ ...QUALITY, fps: 30 })
    expect(echo(await until('stats'))).toMatchObject({ quality: { fps: 30 } })

    events.length = 0
    picker.pick.mockResolvedValueOnce('window:7:0')
    expect(await host.pick()).toEqual({ status: 'picked', kind: 'window' })
    expect(await host.start(request('ok'))).toBe(true)
    expect(echo(await until('stats'))).toMatchObject({ source: { kind: 'window', hwnd: 7 } })
    expect(events.some((event) => event.event === 'ended')).toBe(false)
    // Se o motor cair agora, quem vai para o Chromium é a janela nova.
    expect(host.handOver()).toBe('window:7:0')
  })

  it('a sala caiu: dá para recomeçar; depois de parar, não', async () => {
    const { host, until } = setup()
    await host.pick()
    await host.start(request('sala'))
    expect(await until('ended')).toEqual({ event: 'ended', reason: 'disconnected' })
    expect(await host.start(request('ok', { resume: true }))).toBe(true)
    host.stop()
    expect(await host.start(request('ok', { resume: true }))).toBe(false)
    expect(host.handOver()).toBeNull()
  })

  it('o helper morreu: o Chromium segue com a mesma fonte, uma vez', async () => {
    const { host, picker, until } = setup()
    await host.pick()
    await host.start(request('morre'))
    expect(await until('ended')).toEqual({ event: 'ended', reason: 'helper_exit' })
    expect(host.handOver()).toBe('window:42:0')
    expect(picker.prefer).toHaveBeenCalledExactlyOnceWith('window:42:0')
    expect(host.handOver()).toBeNull()
  })

  // Regressão: a troca de chamada falhava com o helper no ar, o Chromium assumia e o
  // helper seguia transmitindo na chamada antiga, sem ninguém para pará-lo.
  it('o Chromium assume com o helper ainda no ar: ele para', async () => {
    const helper = new FakeChild()
    const { host, until } = setup({ spawnLive: () => helper })
    const gone = new Promise((resolve) => helper.on('close', resolve))
    await host.pick()
    await host.start(request('ok'))
    await until('published')
    expect(host.handOver()).toBe('window:42:0')
    expect(await gone).toBe(0)
  })

  it('motor de fora por falhas: a escolha vai para o Chromium sem começar nada', async () => {
    const { host } = setup()
    await host.pick()
    expect(host.handOver()).toBe('window:42:0')
    expect(await host.start(request('ok'))).toBe(false)
  })

  it('avisa a janela minimizada e a janela sem som (tela sem som não)', async () => {
    const quiet = setup()
    await quiet.host.pick()
    await quiet.host.start(request('mudo'))
    await quiet.until('published')
    expect(quiet.picker.warnNoWindowSound).toHaveBeenCalledWith('native-live.log')

    const hidden = setup()
    hidden.picker.pick.mockResolvedValueOnce('screen:0:0')
    await hidden.host.pick()
    await hidden.host.start(request('minimiza', { audio: false }))
    await hidden.until('source')
    expect(hidden.picker.warnWindowHidden).toHaveBeenCalledOnce()
    expect(hidden.picker.warnNoWindowSound).not.toHaveBeenCalled()
  })

  it('parar enquanto a live anterior ainda sai: a nova não abre', async () => {
    const { host, until } = setup()
    await host.pick()
    await host.start(request('ok'))
    await until('published')
    const again = host.start(request('ok', { resume: true }))
    host.stop()
    expect(await again).toBe(false)
  })

  it('Linux: o seletor é o do sistema (sem fonte no pedido) e a live não recomeça sozinha', async () => {
    const { host, until } = setup({ picksInApp: false })
    expect(await host.pick()).toEqual({ status: 'cancelled' })
    expect(await host.start(request('ok'))).toBe(true)
    expect(echo(await until('stats'))).not.toHaveProperty('source')
    expect(await host.start(request('ok', { resume: true }))).toBe(false)
  })

  it('degrau e prévia inválidos não chegam ao helper', async () => {
    const { host, events, until } = setup()
    await host.pick()
    await host.start(request('ok'))
    await until('stats')
    events.length = 0
    host.setQuality({ ...QUALITY, fps: 500 })
    host.setPreview('sim')
    host.setQuality({ ...QUALITY, fps: 30 })
    expect(echo(await until('stats'))).toMatchObject({ quality: { fps: 30 } })
    expect(events).toHaveLength(1)
  })
})

describe('capacidades pelo helper', () => {
  it('pergunta ao processo de verdade', { timeout: PROCESS_TIMEOUT_MS }, async () => {
    expect(await probeEncoders(() => spawnFake(['capacidades']))).toEqual([
      { codec: 'h265', hardware: true, maxWidth: 8192, maxHeight: 8192, maxFps: 60 }
    ])
  })
})
