import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'

afterEach(() => vi.unstubAllGlobals())

describe('copyText', () => {
  it('diz se copiou', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await expect(copyText('abc')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('abc')
  })

  it('a área de transferência recusou: false', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('x')) } })
    await expect(copyText('abc')).resolves.toBe(false)
  })

  it('sem área de transferência: false', async () => {
    vi.stubGlobal('navigator', {})
    await expect(copyText('abc')).resolves.toBe(false)
  })
})
