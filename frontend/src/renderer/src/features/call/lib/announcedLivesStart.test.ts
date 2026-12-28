import { describe, expect, it, vi } from 'vitest'

// O callStore de verdade puxa LiveKit e áudio: aqui um store zustand com o mesmo campo.
vi.mock('../store/callStore', async () => {
  const { create } = await import('zustand')
  return { useCallStore: create(() => ({ screenSharers: ['ana'], muted: false })) }
})

import { useCallStore } from '../store/callStore'
import { liveAnnounced, onLivesAnnounced } from './announcedLives'
import { startAnnouncedLives } from './announcedLivesStart'

const set = (state: object): void => useCallStore.setState(state as never)

describe('startAnnouncedLives', () => {
  it('acompanha quem a chamada diz que transmite, e só isso', () => {
    const changed = vi.fn()
    onLivesAnnounced(changed)
    const stop = startAnnouncedLives()
    expect(liveAnnounced('ana')).toBe(true)
    changed.mockClear()
    set({ screenSharers: ['bia'] })
    expect(liveAnnounced('ana')).toBe(false)
    expect(liveAnnounced('bia')).toBe(true)
    set({ muted: true })
    expect(changed).toHaveBeenCalledTimes(1)
    stop()
    set({ screenSharers: [] })
    expect(liveAnnounced('bia')).toBe(true)
  })
})
