import { Perm } from '../lib/permissions'
import { serverAccessOf } from './useServerAccess'

const everyone = (permissions: number) => ({ id: 'e', position: 0, permissions, is_default: true })

describe('serverAccessOf', () => {
  it('sem os cargos ainda: mostra o Convidar, mas não Gerar novo link (o servidor decide)', () => {
    expect(serverAccessOf('dono', 'eu', undefined, [])).toEqual({ isOwner: false, canInvite: true, canManageServer: false })
  })

  it('pelos cargos: sem CREATE_INVITE no @everyone, só com um cargo que dá', () => {
    const roles = [everyone(Perm.VIEW_CHANNEL), { id: 'conv', position: 1, permissions: Perm.CREATE_INVITE, is_default: false }]
    expect(serverAccessOf('dono', 'eu', roles, []).canInvite).toBe(false)
    expect(serverAccessOf('dono', 'eu', roles, ['conv']).canInvite).toBe(true)
    expect(serverAccessOf('dono', 'eu', roles, ['conv']).canManageServer).toBe(false)
  })

  it('MANAGE_SERVER libera gerenciar o servidor', () => {
    const roles = [everyone(Perm.CREATE_INVITE), { id: 'ger', position: 1, permissions: Perm.MANAGE_SERVER, is_default: false }]
    expect(serverAccessOf('dono', 'eu', roles, []).canManageServer).toBe(false)
    expect(serverAccessOf('dono', 'eu', roles, ['ger']).canManageServer).toBe(true)
  })

  it('o dono pode tudo', () => {
    expect(serverAccessOf('eu', 'eu', [everyone(0)], [])).toEqual({ isOwner: true, canInvite: true, canManageServer: true })
  })
})
