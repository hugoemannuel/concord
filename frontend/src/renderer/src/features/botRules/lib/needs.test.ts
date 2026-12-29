import { describe, expect, it } from 'vitest'
import { Perm } from '../../servers/lib/permissions'
import { needsOf, neededPermissions, raisedOrder, type BotAccess } from './needs'
import { PLACES, rule } from './ruleFixture'

const talk = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES
const access = (over: Partial<BotAccess> = {}): BotAccess => ({
  asks: { reads: false, permissions: talk },
  has: { reads: false, permissions: talk },
  ...over
})
const giveRole = (role_id: string): ReturnType<typeof rule> =>
  rule({ trigger: { type: 'button', custom_id: 'b' }, actions: [{ type: 'toggle_role', role_id }] })
const hears = rule({ trigger: { type: 'message', match: 'contains', text: 'oi' }, actions: [{ type: 'delete_message' }] })
const ids = (...args: Parameters<typeof needsOf>): string[] => needsOf(...args).map((n) => n.id)

describe('o que falta para funcionar', () => {
  it('nada, quando o bot já pode', () => {
    expect(needsOf([rule()], access(), PLACES)).toEqual([])
    const admin = { reads: true, permissions: Perm.ADMINISTRATOR }
    expect(needsOf([giveRole('r2'), hears], access({ asks: admin, has: admin }), PLACES)).toEqual([])
  })
  it('ler as mensagens e as permissões', () => {
    expect(ids([hears], access(), PLACES)).toEqual(['reads', 'permissions'])
    expect(needsOf([hears], access(), PLACES)[1].text).toBe('Falta ao bot a permissão Gerenciar mensagens em Turma.')
    // O bot pede, mas o servidor ainda não aceitou.
    const asks = { reads: true, permissions: talk | Perm.MANAGE_MESSAGES }
    expect(ids([hears], access({ asks }), PLACES)).toEqual(['reads', 'permissions'])
    expect(ids([hears], access({ asks, has: null }), null)).toEqual([])
  })
  it('ticket: criar e apagar canal, e escolher quem entra', () => {
    const open = rule({ trigger: { type: 'button', custom_id: 'b' }, actions: [{ type: 'open_ticket', content: 'oi' }] })
    const [need] = needsOf([open], access(), PLACES)
    expect(need.text).toBe('Faltam ao bot as permissões Gerenciar canais e Gerenciar cargos em Turma.')
    expect(need.fix).toBe('Dar as permissões')
    expect(neededPermissions([open])).toBe(Perm.VIEW_CHANNEL | Perm.MANAGE_CHANNELS | Perm.MANAGE_ROLES | Perm.SEND_MESSAGES)
    expect(neededPermissions([{ ...open, actions: [{ type: 'close_ticket' }] }])).toBe(Perm.MANAGE_CHANNELS)
  })
  it('regra desligada não pede nada', () => {
    expect(neededPermissions([{ ...hears, enabled: false }])).toBe(0)
    expect(ids([{ ...hears, enabled: false }], access(), PLACES)).toEqual([])
  })
  it('o cargo do bot abaixo do que ele dá', () => {
    const can = { reads: false, permissions: talk | Perm.MANAGE_ROLES }
    const rules = [giveRole('r1'), giveRole('r2')]
    expect(ids(rules, access({ asks: can, has: can }), PLACES)).toEqual(['order'])
    expect(raisedOrder(rules, PLACES)).toEqual(['rb', 'r1', 'outro', 'r2'])
    expect(raisedOrder([giveRole('r2')], PLACES)).toEqual(PLACES.roleOrder)
    expect(ids([giveRole('r1')], access({ asks: can, has: can }), { ...PLACES, botRole: null })).toEqual([])
  })
})
