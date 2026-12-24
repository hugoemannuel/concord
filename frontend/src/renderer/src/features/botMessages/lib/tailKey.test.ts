import { describe, expect, it } from 'vitest'
import { tailKey } from './tailKey'

const pending = (status: string, kind = 'command'): never => ({ status, kind }) as never

describe('tailKey', () => {
  it('muda quando a resposta entra no lugar da espera, e quando a espera falha', () => {
    const waiting = tailKey({ pending: [pending('waiting')], replies: [] })
    expect(tailKey({ pending: [], replies: [{} as never] })).not.toBe(waiting)
    expect(tailKey({ pending: [pending('failed')], replies: [] })).not.toBe(waiting)
  })
  it('botão apertado no meio da conversa não rola nada', () => {
    expect(tailKey({ pending: [pending('waiting', 'component')], replies: [] })).toBe(0)
  })
})
