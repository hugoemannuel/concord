import { describe, expect, it, vi } from 'vitest'
import { liveStarterOf, playLiveStartSound, type LiveStartSoundDeps } from './liveStartSound'

const LIVE = '/api/live-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const screen = (
  user: Record<string, unknown>,
  active = true
): { type: string; payload: unknown } => ({
  type: 'call:screen',
  payload: { call_id: 'call-1', user, active }
})

function deps(over: Partial<LiveStartSoundDeps> = {}): LiveStartSoundDeps {
  return {
    listenerChoseOwn: () => false,
    deafened: () => false,
    isMuted: () => false,
    volume: () => 0.5,
    apiBase: '/api',
    playClip: vi.fn(async () => true),
    playDefault: vi.fn(),
    ...over
  }
}

describe('liveStarterOf', () => {
  it('quem abriu a live no call:screen; o resto não', () => {
    expect(liveStarterOf(screen({ id: 'ana', live_sound_url: LIVE }))).toEqual({
      id: 'ana',
      live_sound_url: LIVE
    })
    expect(liveStarterOf(screen({ id: 'ana' }, false))).toBeNull()
    expect(liveStarterOf(screen({}))).toBeNull()
    expect(liveStarterOf({ type: 'call:joined', payload: { user: { id: 'ana' } } })).toBeNull()
    expect(liveStarterOf({ type: 'call:screen', payload: null })).toBeNull()
  })
})

describe('playLiveStartSound', () => {
  it('toca o som da live de quem abriu, sem o "Live começou"', async () => {
    const d = deps()
    await playLiveStartSound(screen({ id: 'ana', live_sound_url: LIVE }), d)
    expect(d.playClip).toHaveBeenCalledWith(LIVE, 0.5)
    expect(d.playDefault).not.toHaveBeenCalled()
  })

  it('quem ouve trocou ou desligou o "Live começou": vale a escolha dele', async () => {
    const d = deps({ listenerChoseOwn: () => true })
    await playLiveStartSound(screen({ id: 'ana', live_sound_url: LIVE }), d)
    expect(d.playClip).not.toHaveBeenCalled()
    expect(d.playDefault).toHaveBeenCalledWith('live')
  })

  it('sem som da live, pessoa silenciada, mesa no zero ou se falhar: o padrão', async () => {
    const cases: [Record<string, unknown>, Partial<LiveStartSoundDeps>][] = [
      [{ id: 'ana' }, {}],
      [{ id: 'ana', live_sound_url: LIVE }, { isMuted: (id) => id === 'ana' }],
      [{ id: 'ana', live_sound_url: LIVE }, { volume: () => 0 }],
      [{ id: 'ana', live_sound_url: LIVE }, { deafened: () => true }],
      [{ id: 'ana', live_sound_url: LIVE }, { playClip: vi.fn(async () => false) }]
    ]
    for (const [user, over] of cases) {
      const d = deps(over)
      await playLiveStartSound(screen(user), d)
      expect(d.playDefault).toHaveBeenCalledWith('live')
    }
  })

  it('live que não veio de um call:screen (sem saber quem abriu): o padrão', async () => {
    const d = deps()
    await playLiveStartSound({ type: 'call:state', payload: {} }, d)
    expect(d.playClip).not.toHaveBeenCalled()
    expect(d.playDefault).toHaveBeenCalledWith('live')
  })
})
