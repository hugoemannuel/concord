import { afterEach, describe, expect, it, vi } from 'vitest'

const spawn = vi.hoisted(() => vi.fn())
vi.mock('child_process', () => ({ spawn }))
vi.mock('fs', () => ({ existsSync: () => true }))
vi.mock('../screen/screenAudio', () => ({ helperPath: () => 'concord-audio.exe', logAudio: vi.fn() }))

import { startForegroundWatch, stopForegroundWatch } from './foregroundWatch'

afterEach(() => {
  stopForegroundWatch()
  spawn.mockReset()
})

describe('startForegroundWatch', () => {
  it('Windows que recusa abrir o helper (o Node lança): desiste até sair da call, sem derrubar quem chamou', () => {
    spawn.mockImplementation(() => {
      throw new Error('spawn EPERM')
    })
    expect(() => startForegroundWatch(vi.fn())).not.toThrow()
    startForegroundWatch(vi.fn())
    expect(spawn).toHaveBeenCalledOnce()
    stopForegroundWatch()
    startForegroundWatch(vi.fn())
    expect(spawn).toHaveBeenCalledTimes(2)
  })
})
