import type { Aviso } from '../api/avisos'
import { avisoSeenId, nextAviso, resolveTarget } from './avisos'

const now = new Date('2026-12-11T12:00:00Z')
const aviso = (id: string, expires_at = '2026-12-14T10:00:00Z') => ({ id, expires_at }) as Aviso

describe('nextAviso', () => {
  it('o mais antigo que este aparelho ainda não viu e que não venceu', () => {
    const [a, b] = [aviso('a'), aviso('b')]
    expect(nextAviso([a, b], [], now)).toBe(a)
    expect(nextAviso([a, b], [avisoSeenId('a')], now)).toBe(b)
    expect(nextAviso([aviso('a', '2026-12-11T12:00:00Z')], [], now)).toBeNull()
  })
})

describe('resolveTarget', () => {
  it('telas que o celular tem e link https', () => {
    expect(resolveTarget('app:servidores')).toEqual({ kind: 'route', path: '/ranking?aba=servidores' })
    expect(resolveTarget('app:propostas')).toEqual({ kind: 'route', path: '/propostas' })
    expect(resolveTarget('app:novidades')).toEqual({ kind: 'route', path: '/novidades' })
    expect(resolveTarget('app:apoio')).toEqual({ kind: 'apoio' })
    expect(resolveTarget('https://exemplo.com')).toEqual({ kind: 'url', url: 'https://exemplo.com' })
  })

  it('sem botão, tela que o celular não conhece ou esquema perigoso: nada', () => {
    for (const t of ['', 'app:outra-tela', 'javascript:alert(1)', 'http://exemplo.com']) expect(resolveTarget(t)).toBeNull()
  })
})
