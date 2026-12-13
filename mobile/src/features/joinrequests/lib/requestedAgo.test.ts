import { requestedAgo } from './requestedAgo'

const now = Date.parse('2026-12-13T12:00:00Z')
const at = (ms: number) => new Date(now - ms).toISOString()

describe('requestedAgo (app)', () => {
  it('agora, minutos, horas e dias', () => {
    expect(requestedAgo(at(30_000), now)).toBe('agora')
    expect(requestedAgo(at(5 * 60_000), now)).toBe('há 5 min')
    expect(requestedAgo(at(3 * 3600_000), now)).toBe('há 3 h')
    expect(requestedAgo(at(86400_000), now)).toBe('há 1 dia')
    expect(requestedAgo(at(3 * 86400_000), now)).toBe('há 3 dias')
    expect(requestedAgo('lixo', now)).toBe('—')
  })
})
