import { vi } from 'vitest'
import type { CallMedia } from '../lib/livekit'
import type { CallState } from './callStore'
import { createScreenShare } from './screenShareSession'

// Dublês dos testes da minha live: a captura e a chamada em que estou.

const onEnded = new WeakMap<MediaStream, (() => void)[]>()

/** A janela da captura fechou sozinha (o navegador só avisa neste caso, não no `stop`). */
export function closeWindow(stream: MediaStream): void {
  const listeners = onEnded.get(stream) ?? []
  if (listeners.length === 0) throw new Error('ninguém ouve o fim desta captura')
  listeners.forEach((run) => run())
}

export function fakeStream(): MediaStream {
  const listeners: (() => void)[] = []
  const addEventListener = (_: string, run: () => void): void => void listeners.push(run)
  const track = { kind: 'video', stop: vi.fn(), addEventListener }
  const sound = { kind: 'audio', stop: vi.fn() }
  const tracks: object[] = [track, sound]
  const stream = {
    getTracks: () => tracks,
    getVideoTracks: () => [track],
    getAudioTracks: () => tracks.filter((t) => t !== track),
    addTrack: (added: object) => tracks.push(added),
    removeTrack: (gone: object) => tracks.splice(tracks.indexOf(gone), 1)
  } as unknown as MediaStream
  onEnded.set(stream, listeners)
  return stream
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
export function setup(over: Partial<CallState> = {}) {
  let state = {
    status: 'active',
    callId: 'c1',
    canStream: true,
    isScreenSharing: false,
    screenSharers: ['bia'],
    screenShareQuality: null,
    pendingScreenQuality: null,
    localScreenStream: null,
    focusedScreenUserId: null,
    ...over
  } as CallState
  const media = {
    publishScreen: vi.fn(async () => {}),
    updateScreenQuality: vi.fn(async () => {}),
    unpublish: vi.fn(async () => {})
  }
  const announce = vi.fn()
  let connected = true
  const share = createScreenShare({
    get: () => state,
    set: (update) =>
      (state = { ...state, ...(typeof update === 'function' ? update(state) : update) }),
    media: () => (connected ? (media as unknown as CallMedia) : null),
    busy: () => false,
    meId: () => 'eu',
    announce
  })
  return {
    share,
    media,
    announce,
    get: () => state,
    lose: () => (connected = false),
    change: (next: Partial<CallState>) => (state = { ...state, ...next })
  }
}
