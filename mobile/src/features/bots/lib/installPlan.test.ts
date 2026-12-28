import { Perm } from '../../servers/lib/permissions'
import type { InstallTarget } from '../api/bots'
import { publicBot } from './botFixture'
import { DEFAULT_BOT_PERMISSIONS } from './botPermissions'
import { chosenTarget, firstTarget, installPlan } from './installPlan'

const TALK = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES
const target = (over: Partial<InstallTarget> = {}): InstallTarget => ({ id: 's1', name: 'Turma', icon_url: null, installed: false, permissions: TALK, ...over })

describe('o servidor do começo rápido', () => {
  it('o escolhido; sem escolha, o primeiro em que o bot já está ou o primeiro', () => {
    const list = [target(), target({ id: 's2' }), target({ id: 's3', installed: true })]
    expect(chosenTarget(list, 's2')?.id).toBe('s2')
    expect(chosenTarget(list, null)?.id).toBe('s3')
    expect(chosenTarget(list.slice(0, 2), 'saiu')?.id).toBe('s1')
    expect([chosenTarget([], null), chosenTarget(null, 's1')]).toEqual([null, null])
  })
})

describe('o que vai ser aceito ao instalar', () => {
  it('o que o bot pede, menos o que a pessoa não tem e o que ela tirou', () => {
    const bot = publicBot({ default_permissions: TALK | Perm.BAN_MEMBERS })
    const plan = installPlan(bot, target(), Perm.SEND_MESSAGES, false)
    expect(plan.input).toEqual({ permissions: Perm.VIEW_CHANNEL, reads_messages: false })
    expect(plan.offered.map((l) => l.name)).toEqual(['VIEW_CHANNEL', 'SEND_MESSAGES'])
    expect(plan.missing.map((l) => l.name)).toEqual(['BAN_MEMBERS'])
  })

  it('leitura só vai se o bot pede e a pessoa deixou', () => {
    expect(installPlan(publicBot({ reads_messages: true }), target(), 0, true).input.reads_messages).toBe(true)
    expect(installPlan(publicBot({ reads_messages: true }), target(), 0, false).input.reads_messages).toBe(false)
    expect(installPlan(publicBot(), target(), 0, true).input.reads_messages).toBe(false)
  })

  it('tirar Administrador deixa o bot com o básico para conversar, e dá para voltar atrás', () => {
    const bot = publicBot({ default_permissions: Perm.ADMINISTRATOR })
    const admin = target({ permissions: Perm.ADMINISTRATOR })
    const on = installPlan(bot, admin, 0, false)
    expect(on.input.permissions & Perm.ADMINISTRATOR).toBeTruthy()
    expect(on.offered.map((l) => l.name)).toEqual(['ADMINISTRATOR'])
    const off = installPlan(bot, admin, Perm.ADMINISTRATOR, false)
    expect(off.input.permissions).toBe(DEFAULT_BOT_PERMISSIONS)
    expect(off.offered[0].name).toBe('ADMINISTRATOR')
    expect(off.offered.length).toBeGreaterThan(3)
  })

  it('sem servidor escolhido não há plano', () => {
    expect(installPlan(publicBot({ default_permissions: TALK }), null, 0, false).input.permissions).toBe(0)
  })
})

describe('servidor já marcado', () => {
  const list = [target({ id: 'a', installed: true }), target({ id: 'b' }), target({ id: 'c' })]
  it('o de onde a pessoa veio, ou o único que falta', () => {
    expect(firstTarget(list, 'c')).toBe('c')
    expect(firstTarget(list, 'a')).toBeNull()
    expect(firstTarget(list, null)).toBeNull()
    expect(firstTarget(list.slice(0, 2), null)).toBe('b')
    expect(firstTarget(list.slice(0, 2), 'a')).toBeNull()
  })
})
