import { insideMenuGroups, railMenuGroups, type ServerMenuContext } from './serverMenu'

const member: ServerMenuContext = { canInvite: true, canChangeOwnNickname: true, canOpenSettings: false, canManageChannels: false, isOwner: false, canReviewWelcome: false }
const owner: ServerMenuContext = { ...member, isOwner: true, canOpenSettings: true, canManageChannels: true }

describe('insideMenuGroups (menu do nome do servidor)', () => {
  it('membro: convidar, publicar partida, ocultar silenciados, apelido, eventos, notificações e sair', () => {
    expect(insideMenuGroups(member)).toEqual([['invite', 'publishMatch', 'hideMuted', 'profile', 'nickname', 'memberProfile', 'events', 'notifications', 'report', 'leave']])
  })

  it('dono: configurações e apagar no lugar de sair', () => {
    expect(insideMenuGroups(owner)).toEqual([['invite', 'publishMatch', 'createChannel', 'createCategory', 'hideMuted', 'profile', 'nickname', 'memberProfile', 'events', 'notifications', 'settings', 'delete']])
  })

  it('os itens só do menu do ícone nunca entram no menu de dentro', () => {
    const [inside] = insideMenuGroups(owner)
    for (const item of ['markRead', 'mute', 'moveTo', 'level']) expect(inside).not.toContain(item)
  })
})

describe('railMenuGroups (menu do ícone)', () => {
  it('membro: grupos na ordem do menu, sem criar canal nem configurações', () => {
    expect(railMenuGroups(member)).toEqual([['markRead'], ['invite', 'publishMatch'], ['mute', 'notifications', 'hideMuted'], ['level', 'profile', 'nickname', 'memberProfile'], ['events'], ['moveTo'], ['report', 'leave']])
  })

  it('quem gerencia canais e configurações vê criar canal, categoria e configurações', () => {
    expect(railMenuGroups({ ...owner, canReviewWelcome: true })).toEqual([
      ['markRead'],
      ['invite', 'publishMatch'],
      ['mute', 'notifications', 'hideMuted'],
      ['settings', 'level', 'profile', 'nickname', 'memberProfile', 'boasVindas'],
      ['createChannel', 'createCategory', 'events'],
      ['moveTo'],
      ['delete']
    ])
  })

  it('sem permissão de convidar ou de apelido, os itens somem', () => {
    const flat = railMenuGroups({ ...member, canInvite: false, canChangeOwnNickname: false }).flat()
    expect(flat).not.toContain('invite')
    expect(flat).not.toContain('nickname')
  })
})
