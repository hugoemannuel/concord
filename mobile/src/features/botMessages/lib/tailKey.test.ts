import { tailKey } from './tailKey'

const pending = (status: string, over: object = {}): never => ({ status, kind: 'command', room: 'c1', ...over }) as never
const reply = { room: 'c1' } as never

describe('tailKey', () => {
  it('sobe quando a resposta entra no lugar da espera, e quando a espera falha', () => {
    const waiting = tailKey({ pending: [pending('waiting')], replies: [] }, 'c1')
    expect(tailKey({ pending: [], replies: [reply] }, 'c1')).toBeGreaterThan(waiting)
    expect(tailKey({ pending: [pending('failed')], replies: [] }, 'c1')).toBeGreaterThan(waiting)
  })
  it('botão no meio da conversa e outra sala não contam', () => {
    expect(tailKey({ pending: [pending('waiting', { kind: 'component' }), pending('waiting', { room: 'c2' })], replies: [{ room: 'c2' } as never] }, 'c1')).toBe(0)
  })
})
