import { Perm } from './permissions'
import { appServerSections, findAppServerSection } from './appServerSettings'

describe('appServerSections', () => {
  it('só as seções que o app tem e que as permissões abrem', () => {
    expect(appServerSections(Perm.MANAGE_SERVER, false).map((s) => s.id)).toEqual(['overview', 'tag', 'look', 'invites', 'welcome', 'stats', 'bots', 'webhooks', 'plugins', 'ranking', 'salinhas-em-jogo', 'level'])
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'ranking')?.label).toBe('Rank global')
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'join-requests')).toBeUndefined()
    expect(findAppServerSection(Perm.ADMINISTRATOR, false, 'join-requests')?.label).toBe('Pedidos de entrada')
    expect(appServerSections(Perm.KICK_MEMBERS | Perm.BAN_MEMBERS, false).map((s) => s.id)).toEqual(['members', 'bans', 'level'])
    expect(appServerSections(0, false)).toEqual([])
  })

  it('Eventos: só do dono e de quem pode configurar', () => {
    expect(appServerSections(0, false, true).map((s) => s.id)).toEqual(['events'])
    expect(findAppServerSection(0, false, 'events')).toBeUndefined()
    expect(findAppServerSection(0, true, 'events')?.label).toBe('Eventos')
  })

  it('acha a seção pedida só se pode', () => {
    expect(findAppServerSection(Perm.BAN_MEMBERS, false, 'bans')?.label).toBe('Banimentos')
    expect(findAppServerSection(0, false, 'bans')).toBeUndefined()
    expect(findAppServerSection(Perm.MANAGE_SERVER, false, 'roles')).toBeUndefined()
  })
})
