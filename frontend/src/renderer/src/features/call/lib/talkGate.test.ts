import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k)
    }
  })
})

import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'
import { createTalkGate, gateStream, type TalkGate } from './talkGate'

/** AudioParam falso: guarda o que foi marcado e diz o alvo em vigor num instante. */
class FakeParam {
  private events: { at: number; target: number }[] = [{ at: 0, target: 1 }]
  set value(target: number) {
    this.events = [{ at: 0, target }]
  }
  cancelScheduledValues(from: number): void {
    this.events = this.events.filter((e) => e.at < from)
  }
  setTargetAtTime(target: number, at: number): void {
    this.events.push({ at, target })
  }
  at(time: number): number {
    return this.events.filter((e) => e.at <= time).sort((a, b) => a.at - b.at).at(-1)?.target ?? 1
  }
}

const param = new FakeParam()
const ctx = { currentTime: 0, createGain: () => ({ gain: param }) }
const hold = (held: boolean, at: number): void => {
  ctx.currentTime = at
  useTalkKeyStore.setState({ held })
}

let gate: TalkGate
const open = (): void => {
  gate = createTalkGate(ctx as unknown as AudioContext)
}

beforeEach(() => {
  ctx.currentTime = 1
  usePushToTalkStore.setState({ mode: 'push', binding: 'V', releaseMs: 200 })
  useTalkKeyStore.setState({ held: false })
})
afterEach(() => gate?.stop())

describe('createTalkGate', () => {
  it('começa fechado no apertar para falar e aberto na detecção de voz', () => {
    open()
    expect(param.at(1)).toBe(0)
    gate.stop()
    usePushToTalkStore.setState({ mode: 'voice' })
    open()
    expect(param.at(1)).toBe(1)
  })

  it('abre na hora ao apertar e fecha só depois do atraso ao soltar', () => {
    open()
    hold(true, 2)
    expect(param.at(2)).toBe(1)
    hold(false, 5)
    expect(param.at(5.1)).toBe(1)
    expect(param.at(5.21)).toBe(0)
  })

  it('apertar de novo durante o atraso não corta a fala', () => {
    open()
    hold(true, 2)
    hold(false, 5)
    hold(true, 5.1)
    expect(param.at(5.3)).toBe(1)
    expect(param.at(60)).toBe(1)
  })

  it('atraso zero fecha na hora', () => {
    usePushToTalkStore.setState({ releaseMs: 0 })
    open()
    hold(true, 2)
    hold(false, 5)
    expect(param.at(5)).toBe(0)
  })

  it('trocar de modo no meio da chamada vale na hora, nos dois sentidos', () => {
    usePushToTalkStore.setState({ mode: 'voice' })
    open()
    ctx.currentTime = 3
    usePushToTalkStore.getState().setMode('push')
    expect(param.at(3)).toBe(0)
    ctx.currentTime = 4
    usePushToTalkStore.getState().setMode('voice')
    expect(param.at(4)).toBe(1)
  })

  it('escolher a primeira tecla com o modo já ligado fecha o microfone', () => {
    usePushToTalkStore.setState({ binding: null })
    open()
    expect(param.at(1)).toBe(1)
    ctx.currentTime = 3
    usePushToTalkStore.getState().setBinding('V')
    expect(param.at(3)).toBe(0)
  })

  it('mexer no atraso com a tecla apertada não fecha', () => {
    open()
    hold(true, 2)
    ctx.currentTime = 3
    usePushToTalkStore.getState().setReleaseMs(1000)
    expect(param.at(3)).toBe(1)
    hold(false, 4)
    expect(param.at(4.9)).toBe(1)
    expect(param.at(5.1)).toBe(0)
  })

  it('parado, não mexe mais no ganho', () => {
    open()
    gate.stop()
    hold(true, 2)
    expect(param.at(2)).toBe(0)
  })
})

describe('gateStream', () => {
  it('sem o RNNoise o microfone da chamada também passa pelo portão', async () => {
    const out = { getTracks: () => [{ stop: outStop }] }
    const outStop = vi.fn()
    const rawStop = vi.fn()
    const close = vi.fn(async () => {})
    const connected: unknown[] = []
    const link = (next: unknown): unknown => {
      connected.push(next)
      return next
    }
    const node = { gain: param, connect: link }
    const destination = { stream: out }
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'suspended'
        currentTime = 1
        resume = vi.fn(async () => {})
        close = close
        createGain = (): unknown => node
        createMediaStreamSource = (): unknown => ({ connect: link })
        createMediaStreamDestination = (): unknown => destination
      }
    )
    const mic = await gateStream({ getTracks: () => [{ stop: rawStop }] } as unknown as MediaStream)
    expect(mic.stream).toBe(out)
    expect(connected).toEqual([node, destination])
    expect(param.at(1)).toBe(0)
    mic.stop()
    expect(rawStop).toHaveBeenCalled()
    expect(outStop).toHaveBeenCalled()
    expect(close).toHaveBeenCalled()
  })

  it('se nem o portão abre, solta o microfone e o erro sobe', async () => {
    const rawStop = vi.fn()
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('sem áudio')
        }
      }
    )
    const raw = { getTracks: () => [{ stop: rawStop }] } as unknown as MediaStream
    await expect(gateStream(raw)).rejects.toThrow('sem áudio')
    expect(rawStop).toHaveBeenCalled()
  })
})
