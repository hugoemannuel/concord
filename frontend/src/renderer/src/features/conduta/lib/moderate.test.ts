import { describe, expect, it, vi } from 'vitest'
import { moderate, type ModerateDeps } from './moderate'

const proof = new File(['x'], 'a.png', { type: 'image/png' })
const target = { serverId: 's1', userId: 'u1' }

function deps(): ModerateDeps {
  return {
    ban: vi.fn(async () => {}),
    kick: vi.fn(async () => {}),
    report: vi.fn(async () => ({ id: 'r1' })),
    removeMember: vi.fn()
  }
}

describe('moderate', () => {
  it('má conduta vai pelo registro e tira a pessoa da lista', async () => {
    const d = deps()
    await moderate('ban', target, { kind: 'conduct', reason: ' spam ', proofs: [proof] }, d)
    expect(d.report).toHaveBeenCalledWith('s1', 'ban', 'u1', 'spam', [proof])
    expect(d.removeMember).toHaveBeenCalledWith('s1', 'u1')
    expect(d.ban).not.toHaveBeenCalled()
  })
  it('outro motivo bane pela rota de sempre, com o motivo opcional', async () => {
    const d = deps()
    await moderate('ban', target, { kind: 'other', reason: ' inativo ', proofs: [proof] }, d)
    expect(d.ban).toHaveBeenCalledWith('s1', 'u1', 'inativo')
    expect(d.report).not.toHaveBeenCalled()
  })
  it('outro motivo expulsa pela rota de sempre', async () => {
    const d = deps()
    await moderate('kick', target, { kind: 'other', reason: '', proofs: [] }, d)
    expect(d.kick).toHaveBeenCalledWith('s1', 'u1')
  })
  it('expulsão por má conduta registra como kick', async () => {
    const d = deps()
    await moderate('kick', target, { kind: 'conduct', reason: 'ofensa', proofs: [proof] }, d)
    expect(d.report).toHaveBeenCalledWith('s1', 'kick', 'u1', 'ofensa', [proof])
  })
  it('registro não gravado: a pessoa saiu, então sai da lista, e o erro sobe', async () => {
    const d = deps()
    d.report = vi.fn(async () => {
      throw Object.assign(new Error('x'), { code: 'record_not_saved' })
    })
    await expect(moderate('ban', target, { kind: 'conduct', reason: 'a', proofs: [proof] }, d)).rejects.toThrow()
    expect(d.removeMember).toHaveBeenCalledWith('s1', 'u1')
  })
  it('falha no registro não tira ninguém da lista', async () => {
    const d = deps()
    d.report = vi.fn(async () => {
      throw new Error('x')
    })
    await expect(moderate('ban', target, { kind: 'conduct', reason: 'a', proofs: [proof] }, d)).rejects.toThrow()
    expect(d.removeMember).not.toHaveBeenCalled()
  })
})
