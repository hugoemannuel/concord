import { afterEach, describe, expect, it, vi } from 'vitest'
import { liveAnnounced, onLivesAnnounced, setAnnouncedLives } from './announcedLives'

afterEach(() => setAnnouncedLives([]))

describe('announcedLives', () => {
  it('guarda quem está ao vivo segundo a chamada e avisa a cada mudança', () => {
    const changed = vi.fn()
    const off = onLivesAnnounced(changed)
    setAnnouncedLives(['bia'])
    expect(liveAnnounced('bia')).toBe(true)
    expect(liveAnnounced('caio')).toBe(false)
    setAnnouncedLives([])
    expect(liveAnnounced('bia')).toBe(false)
    expect(changed).toHaveBeenCalledTimes(2)
    off()
    setAnnouncedLives(['bia'])
    expect(changed).toHaveBeenCalledTimes(2)
  })
})
