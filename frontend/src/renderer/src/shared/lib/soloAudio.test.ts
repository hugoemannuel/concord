import { describe, expect, it, vi } from 'vitest'
import { claimSoloAudio } from './soloAudio'

describe('claimSoloAudio', () => {
  it('quem começa para o anterior, uma vez só', () => {
    const first = vi.fn()
    const second = vi.fn()
    claimSoloAudio(first)
    claimSoloAudio(second)
    expect(first).toHaveBeenCalledTimes(1)
    const done = claimSoloAudio(second)
    expect(second).not.toHaveBeenCalled()
    done()
    claimSoloAudio(first)
    expect(second).not.toHaveBeenCalled()
  })

  it('o "terminei" de quem já foi parado não solta o atual', () => {
    const first = vi.fn()
    const second = vi.fn()
    const done = claimSoloAudio(first)
    claimSoloAudio(second)
    done()
    claimSoloAudio(first)
    expect(second).toHaveBeenCalledTimes(1)
  })
})
