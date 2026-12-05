import { Perm } from '../../servers/lib/permissions'
import { channelChatPermissions, DIRECT_CHAT_PERMISSIONS, UNKNOWN_CHAT_PERMISSIONS } from './chatPermissions'

describe('channelChatPermissions', () => {
  it('membro comum: reage, não modera nem fixa', () => {
    const p = channelChatPermissions(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ADD_REACTIONS, false)
    expect(p).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: false })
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
})

describe('permissões fixas', () => {
  it('DM e grupo: reage e apaga a sua, sem fixar nem moderar', () => {
    expect(DIRECT_CHAT_PERMISSIONS).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true })
  })

  it('canal ainda sem os cargos carregados: só o que é da própria mensagem', () => {
    expect(UNKNOWN_CHAT_PERMISSIONS).toEqual({ canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true })
  })

  it('@all/@here só com Mencionar todos (MENTION_EVERYONE)', () => {
    expect(channelChatPermissions(Perm.SEND_MESSAGES | Perm.MENTION_EVERYONE, false).canMentionEveryone).toBe(true)
    expect(channelChatPermissions(Perm.SEND_MESSAGES, false).canMentionEveryone).toBe(false)
  })
})
