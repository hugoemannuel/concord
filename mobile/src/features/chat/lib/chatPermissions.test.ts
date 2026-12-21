import { Perm } from '../../servers/lib/permissions'
import { channelChatPermissions, DIRECT_CHAT_PERMISSIONS, UNKNOWN_CHAT_PERMISSIONS } from './chatPermissions'

describe('channelChatPermissions', () => {
  it('membro comum: reage, não modera nem fixa', () => {
    const p = channelChatPermissions(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ADD_REACTIONS, false)
    expect(p).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: false, canCreateTopic: false })
    expect(channelChatPermissions(Perm.USE_EXTERNAL_EMOJIS, false).canUseExternalEmojis).toBe(true)
  })

  it('com Gerenciar mensagens: modera e fixa', () => {
    const p = channelChatPermissions(Perm.VIEW_CHANNEL | Perm.MANAGE_MESSAGES, false)
    expect(p.canModerate).toBe(true)
    expect(p.canPin).toBe(true)
    expect(p.canReact).toBe(false)
  })

  it('canal de sistema (#avisos, #musica): nada é excluído', () => {
    const p = channelChatPermissions(Perm.VIEW_CHANNEL | Perm.MANAGE_MESSAGES, true)
    expect(p.canDeleteOwn).toBe(false)
    expect(p.canModerate).toBe(false)
  })

  it('abrir tópico: só em canal de texto comum, para quem escreve', () => {
    const write = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES
    expect(channelChatPermissions(write, false, { opensTopics: true }).canCreateTopic).toBe(true)
    expect(channelChatPermissions(Perm.VIEW_CHANNEL, false, { opensTopics: true }).canCreateTopic).toBe(false)
    expect(channelChatPermissions(write, true, { opensTopics: true }).canCreateTopic).toBe(false)
  })

  it('tópico fechado pela moderação: só quem modera reage', () => {
    const react = Perm.VIEW_CHANNEL | Perm.ADD_REACTIONS
    expect(channelChatPermissions(react, false, { locked: true }).canReact).toBe(false)
    expect(channelChatPermissions(react | Perm.MANAGE_MESSAGES, false, { locked: true }).canReact).toBe(true)
  })
})

describe('permissões fixas', () => {
  it('DM e grupo: reage e apaga a sua, sem fixar nem moderar', () => {
    expect(DIRECT_CHAT_PERMISSIONS).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false })
  })

  it('canal ainda sem os cargos carregados: só o que é da própria mensagem', () => {
    expect(UNKNOWN_CHAT_PERMISSIONS).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false })
  })

  it('@all/@here só com Mencionar todos (MENTION_EVERYONE)', () => {
    expect(channelChatPermissions(Perm.SEND_MESSAGES | Perm.MENTION_EVERYONE, false).canMentionEveryone).toBe(true)
    expect(channelChatPermissions(Perm.SEND_MESSAGES, false).canMentionEveryone).toBe(false)
  })
})
