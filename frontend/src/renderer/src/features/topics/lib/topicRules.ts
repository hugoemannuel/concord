// Quem pode o quê num tópico e os textos de erro. O servidor confere de novo;
// aqui só se mostra ou esconde.
import type { ArchiveMinutes, Topic } from '../api/topics'
import type { Channel } from '../../servers/api/channels'
import { Perm, combine, has, remove } from '../../servers/lib/permissions'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'

export const TOPIC_NAME_MAX = 100

export const ARCHIVE_OPTIONS: { value: ArchiveMinutes; label: string }[] = [
  { value: 60, label: '1 hora' },
  { value: 1440, label: '24 horas' },
  { value: 4320, label: '3 dias' },
  { value: 10080, label: '7 dias' }
]
export const DEFAULT_ARCHIVE: ArchiveMinutes = 1440

const WRITING = combine(
  Perm.SEND_MESSAGES,
  Perm.ATTACH_FILES,
  Perm.ADD_REACTIONS,
  Perm.MENTION_EVERYONE,
  Perm.SEND_TTS_MESSAGES
)

/** As permissões no tópico: as do canal pai; fechado pela moderação, só ela escreve. */
export function topicPerms(parentPerms: number, locked: boolean): number {
  const perms = remove(parentPerms, Perm.CONNECT)
  const silenced = locked && !has(parentPerms, Perm.MANAGE_MESSAGES)
  return silenced ? remove(perms, WRITING) : perms
}

export interface TopicAbilities {
  /** Renomear, mudar a inatividade, fechar e etiquetar. */
  edit: boolean
  /** Fechar para todos, fixar e apagar. */
  moderate: boolean
}

export function topicAbilities(
  topic: Pick<Topic, 'owner_id' | 'locked'>,
  meId: string | undefined,
  parentPerms: number
): TopicAbilities {
  const moderate = has(parentPerms, Perm.MANAGE_MESSAGES)
  // Quem criou só mexe enquanto ainda escreve no canal, como o servidor exige.
  const writes = has(parentPerms, Perm.SEND_MESSAGES)
  return { moderate, edit: moderate || (writes && topic.owner_id === meId && !topic.locked) }
}

/** Fechado pela moderação e a pessoa não modera: o aviso no lugar do campo de mensagem. */
export function lockedReason(
  topic: Pick<Topic, 'locked'>,
  canSend: boolean,
  forum: boolean
): string | undefined {
  if (!topic.locked || canSend) return undefined
  return `Este ${forum ? 'post' : 'tópico'} foi fechado pela moderação. Só ela pode escrever aqui.`
}

/** Apagado ou sem acesso (o servidor responde igual); outro erro é rede, e dá para tentar de novo. */
export const isTopicGone = (err: unknown): boolean =>
  (err as { status?: number } | null)?.status === 404

/** Dá para criar tópico neste canal: texto comum, para quem escreve nele. */
export function canCreateTopicIn(
  channel: Pick<Partial<Channel>, 'type' | 'is_system'> | undefined,
  channelPerms: number
): boolean {
  if (!channel || channel.is_system) return false
  return (channel.type ?? 'text') === 'text' && has(channelPerms, Perm.SEND_MESSAGES)
}

export const topicCountLabel = (count: number): string =>
  `${count.toLocaleString('pt-BR')} ${count === 1 ? 'mensagem' : 'mensagens'}`

const ERRORS: Record<string, string> = {
  topic_not_found: 'Este tópico não existe mais ou você não tem acesso a ele.',
  invalid_name: 'O nome precisa ter de 1 a 100 caracteres.',
  invalid_archive: 'Escolha um dos prazos da lista.',
  invalid_parent: 'Não dá para criar tópico neste canal.',
  message_not_found: 'Essa mensagem não existe mais.',
  topic_locked: 'Este tópico foi fechado pela moderação.',
  too_many_topics: 'Você criou muitos tópicos em pouco tempo. Espere um pouco e tente de novo.',
  slowmode: 'O modo lento está ligado neste canal. Espere um pouco e tente de novo.'
}

/** Texto do erro de uma ação em tópico: pelo código do servidor, senão o da tela. */
export function topicErrorText(err: unknown, fallback: string): string {
  const code = (err as { code?: unknown } | null)?.code
  return (typeof code === 'string' && ERRORS[code]) || actionErrorMessage(err, fallback)
}
