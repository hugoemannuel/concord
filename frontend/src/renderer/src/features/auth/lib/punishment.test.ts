import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { runLogin, type LoginDeps } from './loginFlow'
import { punishmentFrom, punishmentText, type Punishment } from './punishment'

const ban: Punishment = {
  kind: 'banimento',
  reason: 'Violência',
  ends_at: null,
  servers: [
    { server_id: 'a', name: 'Alfa', action: 'manter' },
    { server_id: 'b', name: 'Beta', action: 'passar', new_owner: 'Bia' },
    { server_id: 'c', name: 'Gama', action: 'apagar' }
  ]
}

describe('punição no login', () => {
  it('banida: sem volta e com o destino dos servidores', () => {
    const t = punishmentText(ban)
    expect(t.title).toBe('Sua conta foi banida')
    expect(t.servers).toEqual(['Alfa: mantido', 'Beta: passou para Bia', 'Gama: apagado'])
  })

  it('suspensa: com data ou até o time liberar', () => {
    const base: Punishment = { ...ban, kind: 'suspensao', servers: [] }
    expect(punishmentText(base).body).toContain('até o time liberar')
    expect(punishmentText({ ...base, ends_at: '2026-12-31T12:00:00Z' }).body).toContain('31/12/2026')
  })

  it('403 sem punição (suspensa pelo painel) segue com a frase de antes', async () => {
    const deps = (body: Record<string, unknown>) =>
      ({ login: vi.fn().mockRejectedValue(new ApiError(403, 'x', 'account_suspended', body)) }) as unknown as LoginDeps
    expect(await runLogin(deps({ punishment: ban }), {} as never, null)).toEqual({ kind: 'punished', punishment: ban })
    expect(await runLogin(deps({}), {} as never, null)).toMatchObject({ kind: 'error', message: expect.stringContaining('suspensa') })
    expect(punishmentFrom(new TypeError('rede'))).toBeNull()
  })
})
