import { has, Perm } from '../../servers/lib/permissions'
import type { Topic } from '../api/topics'

export interface TopicAbilities {
  /** Renomear, fechar e reabrir: quem criou, enquanto pode escrever no canal, ou quem modera. */
  edit: boolean
  /** Apagar e fixar (MANAGE_MESSAGES no canal pai). */
  moderate: boolean
  /** Fechado pela moderação e eu não modero: não escrevo nem reajo. */
  lockedOut: boolean
}

/** O que eu posso num tópico, pelas permissões do canal pai (null = ainda não chegaram). O servidor é quem decide. */
export function topicAbilities(topic: Topic | undefined, meId: string | undefined, parentPerms: number | null): TopicAbilities {
  if (!topic) return { edit: false, moderate: false, lockedOut: false }
  const moderate = parentPerms !== null && has(parentPerms, Perm.MANAGE_MESSAGES)
  const lockedOut = topic.locked && !moderate
  const writes = parentPerms === null || has(parentPerms, Perm.SEND_MESSAGES)
  return { edit: moderate || (topic.owner_id === meId && writes && !lockedOut), moderate, lockedOut }
}
