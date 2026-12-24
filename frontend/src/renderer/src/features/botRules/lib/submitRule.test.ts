import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { BotRule } from '../api/rules'
import { rule } from './ruleFixture'
import { submitRule } from './submitRule'

const now = [rule({ id: 'a' }), rule({ id: 'b' })]
const refusing = (err: unknown) => async (change: (now: BotRule[]) => BotRule[]): Promise<void> => {
  change(now)
  throw err
}

describe('salvar uma regra', () => {
  it('troca só ela na lista de agora', async () => {
    let sent: BotRule[] = []
    const done = await submitRule(async (change) => void (sent = change(now)), rule({ id: 'b', name: 'x' }))
    expect(done).toBeNull()
    expect(sent.map((r) => r.name)).toEqual(['', 'x'])
  })
  it('a recusa vira erro nos campos dela', async () => {
    const err = new ApiError(400, 'x', 'invalid_rules', { errors: [{ path: 'rules[1].trigger.name', message: 'é obrigatório' }] })
    expect(await submitRule(refusing(err), rule({ id: 'b' }))).toEqual({ errors: { 'trigger.name': 'Preencha este campo.' }, notice: '' })
  })
  it('problema em outra regra, ou falha geral, vira aviso', async () => {
    const other = new ApiError(400, 'x', 'invalid_rules', { errors: [{ path: 'rules[0].trigger.name', message: 'é obrigatório' }] })
    expect((await submitRule(refusing(other), rule({ id: 'b' })))?.notice).toBe('Preencha este campo.')
    expect((await submitRule(refusing(new Error('rede')), rule()))?.notice).toContain('Tente de novo')
  })
})
