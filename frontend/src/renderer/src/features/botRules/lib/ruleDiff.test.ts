import { describe, expect, it } from 'vitest'
import type { BotRule } from '../api/rules'
import { planImport, withIds } from './ruleDiff'
import { rule } from './ruleFixture'

const command = (name: string, content: string, id?: string): BotRule =>
  rule({ id, trigger: { type: 'command', name, description: 'x' }, actions: [{ type: 'reply', content }] })
const button = rule({ id: 'b', trigger: { type: 'button', custom_id: 'q' } })

describe('importar', () => {
  const now = [rule({ id: 'a', name: 'Oi' }), command('regras', 'velha', 'r'), button]

  it('juntar: mantém as de antes, troca a do mesmo comando e soma a nova', () => {
    const plan = planImport(now, [command('regras', 'nova'), command('gol', 'x', 'nova')], 'add')
    expect(plan.rules.map((r) => r.id)).toEqual(['a', 'r', 'b', 'nova'])
    expect(plan.rules[1].actions[0].content).toBe('nova')
    expect(plan.changes.map((c) => c.kind)).toEqual(['changed', 'new'])
  })

  it('trocar todas: diz o que sai e o que não muda', () => {
    const same = { ...rule({ name: 'Oi' }), conditions: { cooldown_seconds: 0, role_ids: [], channel_ids: [] } }
    const plan = planImport(now, [same, { ...button, id: undefined, enabled: false }], 'replace')
    expect(plan.changes.map((c) => c.kind)).toEqual(['same', 'changed', 'removed'])
    expect(plan.rules.map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('só mantém o id das regras deste bot', () => {
    const [own, other] = withIds([rule({ id: 'a' }), rule({ id: 'de-outro' })], now)
    expect(own.id).toBe('a')
    expect(other.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('regras sem nome não se confundem', () => {
    const plan = planImport([rule({ id: 'a' })], [rule({ actions: [{ type: 'dm', content: 'x' }] })], 'add')
    expect(plan.rules).toHaveLength(2)
  })
})
