import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { performAction, type ActionDeps } from './performAction'

const deps = (
  send: ActionDeps['send']
): ActionDeps & { toast: { [k: string]: ReturnType<typeof vi.fn> } } => ({
  send,
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() }
})

describe('performAction', () => {
  it('manda a ação com o motivo, avisa o efeito e diz que deu certo', async () => {
    const d = deps(vi.fn().mockResolvedValue({ changed: true }))
    expect(await performAction('suspender', 'u1', 'spam', d)).toBe(true)
    expect(d.send).toHaveBeenCalledWith('suspender', 'u1', 'spam')
    expect(d.toast.success).toHaveBeenCalledWith('Conta suspensa.')
  })
  it('nada mudou: aviso neutro', async () => {
    const d = deps(vi.fn().mockResolvedValue({ changed: false }))
    expect(await performAction('reativar', 'u1', '', d)).toBe(true)
    expect(d.toast.info).toHaveBeenCalledWith('Nada mudou: a conta já estava assim.')
  })
  it('erro: mostra a mensagem do servidor e diz que não deu', async () => {
    const d = deps(
      vi.fn().mockRejectedValue(new ApiError(403, 'x', undefined, { error: 'recusado' }))
    )
    expect(await performAction('reativar', 'u1', '', d)).toBe(false)
    expect(d.toast.error).toHaveBeenCalledWith('recusado')
  })
})
