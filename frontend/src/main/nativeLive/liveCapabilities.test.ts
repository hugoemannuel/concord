import { EventEmitter } from 'events'
import { PassThrough } from 'stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NATIVE_LIVE_UNAVAILABLE, type NativeLiveAvailability } from '../../shared/nativeLive'

vi.mock('electron', () => ({ app: { getPath: () => '' }, ipcMain: {} }))

import {
  nativeLiveAvailability,
  probeEncoders,
  PROBE_TIMEOUT_MS,
  rememberAnswer,
  windowsSupported,
  type AvailabilityDeps
} from './liveCapabilities'

const NVENC = {
  codec: 'h265' as const,
  hardware: true,
  maxWidth: 8192,
  maxHeight: 8192,
  maxFps: 60
}
const CPU = { codec: 'vp9' as const, hardware: false, maxWidth: 1920, maxHeight: 1080, maxFps: 30 }

class FakeProbe extends EventEmitter {
  stdout = new PassThrough()
  kill = vi.fn(() => true)
}

const line = (supported: boolean, encoders: unknown[] = [NVENC]): string =>
  `${JSON.stringify({ event: 'capabilities', supported, encoders })}\n`

describe('probeEncoders', () => {
  afterEach(() => vi.useRealTimers())

  it('lê a linha do helper', async () => {
    const child = new FakeProbe()
    const probe = probeEncoders(() => child)
    // O processo pode acabar antes de a resposta chegar.
    child.emit('exit')
    await new Promise((resolve) => setTimeout(resolve, 5))
    child.stdout.write(line(true))
    expect(await probe).toEqual([NVENC])

    const noGpu = new FakeProbe()
    const software = probeEncoders(() => noGpu)
    noGpu.stdout.write(line(true, [CPU]))
    expect(await software).toEqual([CPU])
  })

  it('não suportado ou não abriu: null; saiu calado: sem resposta', async () => {
    const no = new FakeProbe()
    const unsupported = probeEncoders(() => no)
    no.stdout.write(line(false))
    expect(await unsupported).toBeNull()

    const quiet = new FakeProbe()
    const silent = probeEncoders(() => quiet)
    quiet.emit('close')
    expect(await silent).toBe('late')

    expect(
      await probeEncoders(() => {
        throw new Error('ENOENT')
      })
    ).toBeNull()
  })

  it('travou: mata e segue sem o motor nativo', async () => {
    vi.useFakeTimers()
    const child = new FakeProbe()
    const probe = probeEncoders(() => child)
    await vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS)
    expect(child.kill).toHaveBeenCalled()
    expect(await probe).toBe('late')
  })
})

describe('rememberAnswer', () => {
  const answer = (over: object = {}): NativeLiveAvailability => ({
    ...NATIVE_LIVE_UNAVAILABLE,
    ...over
  })

  // Regressão: a placa lenta uma vez deixava o motor de fora até o app reabrir.
  it('a resposta vale até fechar o app; a que não veio a tempo, não', async () => {
    const read = vi.fn(async () => answer({ available: true }))
    read.mockResolvedValueOnce(answer({ late: true }))
    const ask = rememberAnswer(read)
    expect(await Promise.all([ask(), ask()])).toEqual([
      answer({ late: true }),
      answer({ late: true })
    ])
    expect(read).toHaveBeenCalledTimes(1)
    expect(await ask()).toMatchObject({ available: true })
    expect(await ask()).toMatchObject({ available: true })
    expect(read).toHaveBeenCalledTimes(2)
  })
})

describe('nativeLiveAvailability', () => {
  const deps = (over: Partial<AvailabilityDeps> = {}): AvailabilityDeps => ({
    platform: 'win32',
    release: '10.0.22631',
    hidesBorder: false,
    helperExists: () => true,
    nvidiaOnly: () => false,
    encoders: async () => [NVENC, CPU],
    ...over
  })
  const OFF = { available: false, auto: false, picker: false, encoders: [] }
  const off = (why: string): object => ({ ...OFF, why })

  it('Windows: liga sozinho, na placa ou no processador', async () => {
    expect(await nativeLiveAvailability(deps())).toEqual({
      available: true,
      auto: true,
      picker: true,
      encoders: [NVENC, CPU]
    })
    expect(await nativeLiveAvailability(deps({ encoders: async () => [CPU] }))).toMatchObject({
      available: true,
      auto: true
    })
  })

  it('Windows antigo, sem helper ou helper que não responde: Chromium', async () => {
    const encoders = vi.fn(async () => [NVENC])
    expect(await nativeLiveAvailability(deps({ release: '10.0.18363', encoders }))).toEqual(
      off('windows antigo')
    )
    expect(await nativeLiveAvailability(deps({ helperExists: () => false, encoders }))).toEqual(
      off('sem helper')
    )
    expect(encoders).not.toHaveBeenCalled()
    const quiet = off('helper não respondeu')
    expect(await nativeLiveAvailability(deps({ encoders: async () => null }))).toEqual(quiet)
    expect(await nativeLiveAvailability(deps({ encoders: async () => [] }))).toEqual(quiet)
    const late = { ...quiet, late: true }
    expect(await nativeLiveAvailability(deps({ encoders: async () => 'late' }))).toEqual(late)
  })

  // Regressão: no Windows 10 a borda amarela voltava para quem pediu para ocultá-la.
  it('pediu sem borda amarela: no Windows 10 só o Chromium consegue', async () => {
    const at = (release: string): Promise<unknown> =>
      nativeLiveAvailability(deps({ release, hidesBorder: true }))
    expect(await at('10.0.19045')).toEqual(off('borda amarela'))
    expect(await at('10.0.22000')).toMatchObject({ available: true })
  })

  it('Linux: como sempre, liga sozinho só com NVIDIA e usa o seletor do sistema', async () => {
    const linux = { platform: 'linux' as const, encoders: async () => null }
    expect(await nativeLiveAvailability(deps({ ...linux, nvidiaOnly: () => true }))).toEqual({
      available: true,
      auto: true,
      picker: false,
      encoders: []
    })
    expect(await nativeLiveAvailability(deps(linux))).toMatchObject({
      available: true,
      auto: false
    })
    expect(await nativeLiveAvailability(deps({ platform: 'darwin' }))).toEqual(OFF)
  })

  it('windowsSupported: a partir do Windows 10 2004', () => {
    expect(windowsSupported('10.0.19041')).toBe(true)
    expect(windowsSupported('10.0.26300')).toBe(true)
    expect(windowsSupported('10.0.17763')).toBe(false)
    expect(windowsSupported('6.1.7601')).toBe(false)
  })
})
