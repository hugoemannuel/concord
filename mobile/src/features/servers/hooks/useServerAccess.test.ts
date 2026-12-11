import { Perm } from '../lib/permissions'
import { serverAccessOf } from './useServerAccess'

const everyone = (permissions: number) => ({ id: 'e', position: 0, permissions, is_default: true })

describe('serverAccessOf', () => {
  it('sem os cargos ainda: mostra o Convidar (o servidor decide)', () => {
    expect(serverAccessOf('dono', 'eu', undefined, [])).toEqual({ isOwner: false, canInvite: true })
  })

  it('pelos cargos: sem CREATE_INVITE no @everyone, só com um cargo que dá', () => {
    const roles = [everyone(Perm.VIEW_CHANNEL), { id: 'conv', position: 1, permissions: Perm.CREATE_INVITE, is_default: false }]
    expect(serverAccessOf('dono', 'eu', roles, []).canInvite).toBe(false)
    expect(serverAccessOf('dono', 'eu', roles, ['conv']).canInvite).toBe(true)
  })

  it('o dono pode tudo', () => {
    expect(serverAccessOf('eu', 'eu', [everyone(0)], [])).toEqual({ isOwner: true, canInvite: true })
  })
})
