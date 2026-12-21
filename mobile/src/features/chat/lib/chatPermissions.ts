import { has, Perm } from '../../servers/lib/permissions'

/** O que o chat deixa a pessoa fazer nas mensagens (só mostra ou esconde: quem decide é o servidor). */
export interface ChatPermissions {
  canReact: boolean
  /** Apagar mensagens dos outros (MANAGE_MESSAGES). */
  canModerate: boolean
  /** Fixar e desafixar: só em canal, com MANAGE_MESSAGES (como no desktop). */
  canPin: boolean
  /** Apagar a própria mensagem: nos canais de sistema (#avisos, #musica) nada é excluído. */
  canDeleteOwn: boolean
  /** @all/@here e cargos não mencionáveis (MENTION_EVERYONE): só em canal. */
  canMentionEveryone: boolean
  /** Emojis de outros servidores (USE_EXTERNAL_EMOJIS); em DM, livres. */
  canUseExternalEmojis: boolean
  /** Abrir um tópico a partir de uma mensagem: só em canal de texto, para quem escreve nele. */
  canCreateTopic: boolean
}

/** O que muda conforme a sala: canal de texto abre tópicos; tópico fechado pela moderação não aceita reação. */
export interface RoomRules {
  opensTopics?: boolean
  locked?: boolean
}

/** DM e grupos: sem cargos; fixar é só de canal. */
export const DIRECT_CHAT_PERMISSIONS: ChatPermissions = { canReact: true, canModerate: false, canPin: false, canDeleteOwn: true, canMentionEveryone: false, canUseExternalEmojis: true, canCreateTopic: false }

/** Canal cujos cargos ainda não chegaram: só o que vale para a própria mensagem (o servidor recusa o resto). */
export const UNKNOWN_CHAT_PERMISSIONS: ChatPermissions = DIRECT_CHAT_PERMISSIONS

/** A partir das permissões da pessoa no canal (servers/lib/channelAccess). */
export function channelChatPermissions(channelPerms: number, isSystemChannel: boolean, { opensTopics = false, locked = false }: RoomRules = {}): ChatPermissions {
  const moderate = has(channelPerms, Perm.MANAGE_MESSAGES)
  return {
    canReact: has(channelPerms, Perm.ADD_REACTIONS) && (moderate || !locked),
    canModerate: moderate && !isSystemChannel,
    canPin: moderate,
    canDeleteOwn: !isSystemChannel,
    canMentionEveryone: has(channelPerms, Perm.MENTION_EVERYONE),
    canUseExternalEmojis: has(channelPerms, Perm.USE_EXTERNAL_EMOJIS),
    canCreateTopic: opensTopics && !isSystemChannel && has(channelPerms, Perm.SEND_MESSAGES)
  }
}
