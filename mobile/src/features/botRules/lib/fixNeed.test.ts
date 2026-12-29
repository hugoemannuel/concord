import { Perm } from '../../servers/lib/permissions'
import { fixNeed, type FixApi } from './fixNeed'
import type { BotAccess } from './needs'
import { PLACES, rule } from './ruleFixture'

const fake = (): FixApi => ({ update: jest.fn(async () => {}), install: jest.fn(async () => {}), reorder: jest.fn(async () => {}) })
const rules = [rule({ actions: [{ type: 'add_role', role_id: 'r1' }] })]
const asks = { reads: false, permissions: Perm.SEND_MESSAGES }

describe('resolver o que falta', () => {
  it('ler: muda o que o bot pede e o aceite do servidor', async () => {
    const api = fake()
    await fixNeed('reads', rules, { access: { asks, has: asks }, places: PLACES }, api)
    expect(api.update).toHaveBeenCalledWith({ reads_messages: true, default_permissions: Perm.SEND_MESSAGES })
    expect(api.install).toHaveBeenCalledWith({ permissions: Perm.SEND_MESSAGES, reads_messages: true })
  })
  it('permissão: soma, sem tirar o que já tinha nem ligar a leitura', async () => {
    const api = fake()
    const access: BotAccess = { asks: { reads: false, permissions: Perm.MANAGE_ROLES }, has: { reads: true, permissions: Perm.ADD_REACTIONS } }
    await fixNeed('permissions', rules, { access, places: PLACES }, api)
    expect(api.update).not.toHaveBeenCalled()
    expect(api.install).toHaveBeenCalledWith({ permissions: Perm.ADD_REACTIONS | Perm.MANAGE_ROLES, reads_messages: true })
  })
  it('fora do servidor, só muda o pedido', async () => {
    const api = fake()
    await fixNeed('permissions', rules, { access: { asks, has: null }, places: null }, api)
    expect(api.update).toHaveBeenCalledTimes(1)
    expect(api.install).not.toHaveBeenCalled()
  })
  it('ordem: sobe o cargo do bot', async () => {
    const api = fake()
    await fixNeed('order', rules, { access: { asks, has: asks }, places: PLACES }, api)
    expect(api.reorder).toHaveBeenCalledWith(['rb', 'r1', 'outro', 'r2'])
    await fixNeed('order', rules, { access: { asks, has: asks }, places: null }, api)
    expect(api.reorder).toHaveBeenCalledTimes(1)
  })
})
