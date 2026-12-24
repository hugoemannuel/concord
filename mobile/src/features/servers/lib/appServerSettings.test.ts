import { Perm } from './permissions'
import { appServerSections, findAppServerSection } from './appServerSettings'

describe('appServerSections', () => {
  it('só as seções que o app tem e que as permissões abrem', () => {
    expect(appServerSections(Perm.MANAGE_SERVER, false).map((s) => s.id)).toEqual(['overview', 'join-requests', 'bots', 'webhooks', 'plugins', 'ranking'])
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'ranking')?.label).toBe('Rank global')
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'join-requests')?.label).toBe('Pedidos de entrada')
    expect(appServerSections(Perm.KICK_MEMBERS | Perm.BAN_MEMBERS, false).map((s) => s.id)).toEqual(['members', 'bans'])
    expect(appServerSections(0, false)).toEqual([])
  })

  it('acha a seção pedida só se pode', () => {
    expect(findAppServerSection(Perm.BAN_MEMBERS, false, 'bans')?.label).toBe('Banimentos')
    expect(findAppServerSection(0, false, 'bans')).toBeUndefined()
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'roles')).toBeUndefined()
  })
})
