import { describe, expect, it, vi } from 'vitest'
import { unbanAndWithdraw } from './unban'

const deps = () => ({ unban: vi.fn(async () => {}), withdraw: vi.fn(async () => {}) })

describe('unbanAndWithdraw', () => {
  it('só desbanir não mexe no registro', async () => {
    const d = deps()
    expect(await unbanAndWithdraw('s1', 'u1', [], d)).toBe('none')
    expect(d.unban).toHaveBeenCalledWith('s1', 'u1')
    expect(d.withdraw).not.toHaveBeenCalled()
  })
  it('desbanir e retirar tira todos os registros de banimento da pessoa', async () => {
    const d = deps()
    expect(await unbanAndWithdraw('s1', 'u1', ['r1', 'r2'], d)).toBe('withdrawn')
    expect(d.withdraw).toHaveBeenCalledWith('s1', 'r1')
    expect(d.withdraw).toHaveBeenCalledWith('s1', 'r2')
  })
  it('desbanimento recusado não retira', async () => {
    const d = deps()
    d.unban.mockRejectedValue(new Error('x'))
    await expect(unbanAndWithdraw('s1', 'u1', ['r1'], d)).rejects.toThrow()
    expect(d.withdraw).not.toHaveBeenCalled()
  })
  it('falha ao retirar não desfaz o desbanimento', async () => {
    const d = deps()
    d.withdraw.mockRejectedValueOnce(new Error('x'))
    expect(await unbanAndWithdraw('s1', 'u1', ['r1', 'r2'], d)).toBe('withdraw_failed')
  })
})
