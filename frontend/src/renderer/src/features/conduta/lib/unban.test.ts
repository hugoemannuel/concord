import { describe, expect, it, vi } from 'vitest'
import { unbanAndWithdraw } from './unban'

const deps = () => ({ unban: vi.fn(async () => {}), withdraw: vi.fn(async () => {}) })

describe('unbanAndWithdraw', () => {
  it('só desbanir não mexe no registro', async () => {
    const d = deps()
    expect(await unbanAndWithdraw('s1', 'u1', null, d)).toBe(false)
    expect(d.unban).toHaveBeenCalledWith('s1', 'u1')
    expect(d.withdraw).not.toHaveBeenCalled()
  })
  it('desbanir e retirar faz os dois, nessa ordem', async () => {
    const d = deps()
    expect(await unbanAndWithdraw('s1', 'u1', 'r1', d)).toBe(true)
    expect(d.withdraw).toHaveBeenCalledWith('s1', 'r1')
  })
  it('desbanimento recusado não retira', async () => {
    const d = deps()
    d.unban.mockRejectedValue(new Error('x'))
    await expect(unbanAndWithdraw('s1', 'u1', 'r1', d)).rejects.toThrow()
    expect(d.withdraw).not.toHaveBeenCalled()
  })
})
