import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NativeLiveEvent, NativeLivePick } from '../../../../../shared/nativeLive'

vi.mock('../api/calls', () => ({
  getScreenToken: vi.fn(async () => ({ token: 'jwt', identity: 'eu:screen' }))
}))
vi.mock('../../../shared/lib/config', () => ({ LIVEKIT_URL: 'wss://salinha.example' }))
vi.mock('./windowAudio', () => ({ notePickedSource: vi.fn() }))
vi.mock('./screenCleanup', () => ({ notifyScreenShareEnded: vi.fn() }))
const preview = vi.hoisted(() => ({ renew: vi.fn(), stop: vi.fn() }))
vi.mock('./nativeLivePreview', () => ({
  NativeLivePreview: class {
    stream = { previa: true }
    push = vi.fn()
    renew = preview.renew
    stop = preview.stop
  }
}))

import { useNativeLiveStore } from '../store/nativeLiveStore'
import { takeEngineEvents } from './liveEngineLog'
import type { CallMedia } from './livekit'
import {
  followNativeLive,
  nativeLiveActive,
  stopNativeLive,
  tryNativeLive,
  type NativeShareRequest
} from './nativeLiveShare'
import { switchNativeSource } from './nativeLiveSwitch'
import { saveScreenQuality } from './screenShareQuality'

// Trocar a janela com a live no ar pelo motor do Windows (e o do Linux), com uma ponte falsa.

const listeners = new Set<(event: NativeLiveEvent) => void>()
const picked = (kind: 'window' | 'screen'): NativeLivePick => ({ status: 'picked', kind })
const bridge = {
  pick: vi.fn(async (): Promise<NativeLivePick> => picked('window')),
  start: vi.fn(async () => true),
  setQuality: vi.fn(),
  setPreview: vi.fn(),
  handOver: vi.fn(async (): Promise<string | null> => 'window:7:0'),
  stop: vi.fn(),
  onEvent: vi.fn((cb: (event: NativeLiveEvent) => void) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  })
}
const emit = (event: NativeLiveEvent): void => [...listeners].forEach((listener) => listener(event))
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))
const publish = (): void => emit({ event: 'published', codec: 'h264', audio: true })
const started = (): unknown[] => bridge.start.mock.calls.map((call) => (call as unknown[])[0])

function available(picker: boolean): void {
  const hardware = {
    codec: 'h265' as const,
    hardware: true,
    maxWidth: 8192,
    maxHeight: 8192,
    maxFps: 60
  }
  const availability = { available: true, auto: true, picker, encoders: picker ? [hardware] : [] }
  useNativeLiveStore.getState().noteGood()
  useNativeLiveStore.setState({ failed: false, availability, load: async () => availability })
}

/** Uma live no ar, com a primeira janela. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
async function onAir() {
  const media = { setNativeScreen: vi.fn() } as unknown as CallMedia
  const request = {
    callId: 'c1',
    quality: { resolution: '1080p', frameRate: 30 } as const,
    media,
    isCurrent: () => true,
    onQuality: vi.fn(),
    onEnded: vi.fn()
  } satisfies NativeShareRequest
  const going = tryNativeLive(request)
  await flush()
  publish()
  await going
  bridge.pick.mockClear()
  bridge.start.mockClear()
  return request
}

/** O seletor aberto até a pessoa responder. */
function openPicker(): (pick: NativeLivePick) => void {
  let answer: (pick: NativeLivePick) => void = () => {}
  bridge.pick.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  return (pick) => answer(pick)
}

beforeEach(() => {
  vi.stubGlobal('window', { api: { nativeLive: bridge } })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})
afterEach(() => {
  stopNativeLive(null)
  listeners.clear()
  takeEngineEvents()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('trocar a janela da live no Windows', () => {
  beforeEach(() => available(true))

  it('a live segue no ar com o seletor aberto; escolheu, ela continua com a janela nova', async () => {
    const live = await onAir()
    const choose = openPicker()
    const switching = switchNativeSource()
    await flush()
    expect(bridge.start).not.toHaveBeenCalled()
    expect(nativeLiveActive()).toBe(true)

    // A qualidade é a que a pessoa deixou no seletor.
    saveScreenQuality({ resolution: '720p', frameRate: 60 })
    choose(picked('screen'))
    await flush()
    publish()
    expect(await switching).toBe(true)
    expect(started()).toEqual([expect.objectContaining({ resume: false })])
    expect(live.onQuality).toHaveBeenCalledExactlyOnceWith({ resolution: '720p', frameRate: 60 })
    expect(preview.renew).toHaveBeenCalled()
    expect(preview.stop).not.toHaveBeenCalled()
    // Ninguém fica sabendo de um fim, porque não houve.
    expect(live.onEnded).not.toHaveBeenCalled()
    expect(bridge.stop).not.toHaveBeenCalled()
    expect(nativeLiveActive()).toBe(true)
  })

  it('fechou o seletor: nada muda', async () => {
    const live = await onAir()
    bridge.pick.mockResolvedValueOnce({ status: 'cancelled' })
    expect(await switchNativeSource()).toBe(false)
    expect(bridge.start).not.toHaveBeenCalled()
    expect(bridge.stop).not.toHaveBeenCalled()
    expect(live.onEnded).not.toHaveBeenCalled()
    expect(nativeLiveActive()).toBe(true)
  })

  it('a janela escolhida sumiu ou o seletor falhou: avisa quem chamou, e a live segue', async () => {
    const live = await onAir()
    bridge.pick.mockResolvedValueOnce({ status: 'missing' })
    await expect(switchNativeSource()).rejects.toThrow()
    bridge.pick.mockRejectedValueOnce(new Error('ipc'))
    await expect(switchNativeSource()).rejects.toThrow('ipc')
    expect(bridge.start).not.toHaveBeenCalled()
    expect(live.onEnded).not.toHaveBeenCalled()
    expect(nativeLiveActive()).toBe(true)
  })

  it.each(['parei', 'a janela antiga fechou'])(
    '%s com o seletor aberto: a escolha não religa nada',
    async (how) => {
      const live = await onAir()
      const choose = openPicker()
      const switching = switchNativeSource()
      if (how === 'parei') stopNativeLive(live.media)
      else emit({ event: 'ended', reason: 'capture_ended' })
      await flush()
      choose(picked('window'))
      expect(await switching).toBe(false)
      expect(bridge.start).not.toHaveBeenCalled()
      expect(nativeLiveActive()).toBe(false)
    }
  )

  it('o motor não abriu a janela nova: o Chromium assume com ela', async () => {
    const live = await onAir()
    bridge.start.mockResolvedValueOnce(false)
    expect(await switchNativeSource()).toBe(true)
    expect(live.onEnded).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ next: 'chromium', sourceId: 'window:7:0' })
    )
  })

  it('a sala caiu com o seletor aberto: recomeça na antiga e ainda aceita a troca', async () => {
    const live = await onAir()
    const choose = openPicker()
    const switching = switchNativeSource()
    emit({ event: 'ended', reason: 'disconnected' })
    await flush()
    publish()
    await flush()
    choose(picked('window'))
    await flush()
    publish()
    expect(await switching).toBe(true)
    expect(started()).toEqual([
      expect.objectContaining({ resume: true }),
      expect.objectContaining({ resume: false })
    ])
    expect(live.onEnded).not.toHaveBeenCalled()
  })

  it('mudei de chamada com o seletor aberto: a troca vale na chamada nova', async () => {
    await onAir()
    const choose = openPicker()
    const switching = switchNativeSource()
    const media = { setNativeScreen: vi.fn() } as unknown as CallMedia
    followNativeLive(media, 'c2')
    await flush()
    publish()
    await flush()
    choose(picked('window'))
    await flush()
    publish()
    expect(await switching).toBe(true)
    expect(media.setNativeScreen).toHaveBeenLastCalledWith(expect.objectContaining({ live: true }))
  })
})

describe('trocar a janela da live no Linux (o seletor é o do sistema)', () => {
  beforeEach(() => available(false))

  it('a live anterior acaba para o sistema abrir o seletor; escolheu, ela volta', async () => {
    const live = await onAir()
    const switching = switchNativeSource()
    await flush()
    publish()
    expect(await switching).toBe(true)
    expect(bridge.pick).not.toHaveBeenCalled()
    expect(started()).toEqual([expect.objectContaining({ resume: false })])
    expect(live.onEnded).not.toHaveBeenCalled()
  })

  it('fechou o seletor: não há mais o que mostrar, e a live acaba', async () => {
    const live = await onAir()
    const switching = switchNativeSource()
    await flush()
    emit({ event: 'error', code: 'capture_denied', message: 'x' })
    emit({ event: 'ended', reason: 'capture_denied' })
    expect(await switching).toBe(false)
    expect(live.onEnded).toHaveBeenCalledExactlyOnceWith({ next: 'nothing' })
    expect(nativeLiveActive()).toBe(false)
  })
})

it('sem live nativa no ar não há o que trocar', async () => {
  available(true)
  expect(await switchNativeSource()).toBe(false)
  expect(bridge.pick).not.toHaveBeenCalled()
})
