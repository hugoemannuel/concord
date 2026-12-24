import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { returnToProgram } from './returnToProgram'

const assign = vi.fn()

beforeEach(() => assign.mockReset())
afterEach(() => vi.unstubAllGlobals())

describe('returnToProgram', () => {
  it('no navegador leva a própria aba', async () => {
    vi.stubGlobal('window', { location: { assign } })
    expect(await returnToProgram('https://claude.ai/cb?code=x')).toBe(true)
    expect(assign).toHaveBeenCalledWith('https://claude.ai/cb?code=x')
  })

  it('no aplicativo pede ao processo principal, sem sair da página', async () => {
    const back = vi.fn().mockResolvedValue(false)
    vi.stubGlobal('window', {
      location: { assign },
      api: { authorizeLinks: { returnToProgram: back } }
    })
    expect(await returnToProgram('cursor://x/cb?code=x')).toBe(false)
    expect(back).toHaveBeenCalledWith('cursor://x/cb?code=x')
    expect(assign).not.toHaveBeenCalled()
  })

  it.each(['javascript:alert(1)', 'http://exemplo.com/cb', ''])('não vai para %j', async (url) => {
    vi.stubGlobal('window', { location: { assign } })
    expect(await returnToProgram(url)).toBe(false)
    expect(assign).not.toHaveBeenCalled()
  })
})
