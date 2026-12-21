import { ApiError } from '../../../shared/api/client'
import type { Message } from '../../chat/api/messages'
import { messagePreview } from '../../chat/lib/messagePreview'
import { permissionError } from '../../servers/lib/permissions'
import type { AutoArchiveMinutes } from '../api/topics'

export const MAX_TOPIC_NAME = 100

export const ARCHIVE_OPTIONS: { value: AutoArchiveMinutes; label: string }[] = [
  { value: 60, label: '1 hora' },
  { value: 1440, label: '24 horas' },
  { value: 4320, label: '3 dias' },
  { value: 10080, label: '7 dias' }
]

export const messageCountLabel = (count: number): string => (count === 1 ? '1 mensagem' : `${count} mensagens`)

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const pad = (n: number): string => String(n).padStart(2, '0')

/** Há quanto tempo foi a última atividade; depois de uma semana, a data. */
export function activityLabel(iso: string, now: number): string {
  const at = new Date(iso)
  const elapsed = now - at.getTime()
  if (elapsed < MINUTE) return 'agora'
  if (elapsed < HOUR) return `há ${Math.floor(elapsed / MINUTE)} min`
  if (elapsed < DAY) return `há ${Math.floor(elapsed / HOUR)} h`
  const days = Math.floor(elapsed / DAY)
  if (days < 7) return days === 1 ? 'há 1 dia' : `há ${days} dias`
  return `${pad(at.getDate())}/${pad(at.getMonth() + 1)}/${at.getFullYear()}`
}

const SUGGESTED_LENGTH = 50

/** Nome sugerido ao criar a partir de uma mensagem: o começo dela. */
export function suggestedTopicName(source: Pick<Message, 'content'> | null | undefined): string {
  return source ? messagePreview(source).slice(0, SUGGESTED_LENGTH).trim() : ''
}

const ERRORS: Record<string, string> = {
  topic_not_found: 'Este tópico não existe mais ou você não tem acesso a ele.',
  invalid_name: `O nome precisa ter de 1 a ${MAX_TOPIC_NAME} caracteres.`,
  invalid_parent: 'Não dá para criar tópico neste canal.',
  message_not_found: 'Essa mensagem não existe mais.',
  topic_locked: 'Este tópico foi fechado pela moderação.',
  too_many_topics: 'Você criou muitos tópicos em pouco tempo. Espere um pouco e tente de novo.',
  tag_required: 'Escolha pelo menos uma etiqueta.',
  invalid_tags: 'Uma das etiquetas não existe mais neste fórum.',
  content_required: 'Escreva a mensagem ou anexe um arquivo.',
  content_too_long: 'A mensagem passou do limite de caracteres.'
}

/** Mensagem em português para o erro de uma ação de tópico ou post. */
export function topicErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback
  if (err.code === 'slowmode') return `Modo lento: aguarde ${Number(err.body.retry_after) || 1} s para criar outro.`
  return ERRORS[err.code ?? ''] ?? permissionError(err.code, fallback)
}
