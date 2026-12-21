// Cópia do desktop (frontend/src/renderer/src/features/agenda/lib/agendaText.ts): mantenha os textos iguais.
import { ApiError } from '../../../shared/api/client'

/** Pendentes por pessoa (os mesmos tetos do servidor). */
export const MAX_SCHEDULED = 25
export const MAX_REMINDERS = 100

/** Por que a mensagem não saiu (os motivos de backend/internal/agenda/reasons.go). */
const FAIL_TEXT: Record<string, string> = {
  room_gone: 'A conversa foi apagada ou você não tem mais acesso a ela.',
  no_permission: 'Você não pode mais mandar mensagem nesse canal ou tópico.',
  dm_closed: 'Você não pode mais mandar mensagem nessa conversa.',
  slowmode: 'O canal está em modo lento e ainda não era a sua vez.',
  reply_gone: 'A mensagem que você respondia foi apagada. Se reagendar, ela vai sem a resposta.',
  late: 'Não deu para enviar na hora marcada.'
}

export function failText(reason: string | undefined): string {
  return FAIL_TEXT[reason ?? ''] ?? 'Não deu para enviar.'
}

const ERROR_TEXT: Record<string, string> = {
  ...FAIL_TEXT,
  // Na hora de enviar ou reagendar, o servidor já tirou a resposta.
  reply_gone: 'A mensagem que você respondia foi apagada. Tente de novo para mandar sem a resposta.',
  invalid: 'Esse texto não pode ser enviado.',
  invalid_time: 'Escolha um horário que ainda não passou e dentro do limite.',
  sending: 'Essa mensagem já está sendo enviada.'
}

function errorText(err: unknown, notFound: string, full: string, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback
  if (err.code === 'not_found') return notFound
  if (err.code === 'agenda_full') return full
  return ERROR_TEXT[err.code ?? ''] ?? fallback
}

/** Aviso de uma ação que falhou nas mensagens agendadas. */
export function scheduleErrorText(err: unknown, fallback: string): string {
  return errorText(
    err,
    'Essa mensagem não está mais agendada.',
    `Você já tem ${MAX_SCHEDULED} mensagens agendadas. Apague uma para agendar outra.`,
    fallback
  )
}

/** Aviso de uma ação que falhou nos lembretes. */
export function reminderErrorText(err: unknown, fallback: string): string {
  return errorText(
    err,
    'Essa mensagem não existe mais ou você perdeu o acesso a ela.',
    `Você já tem ${MAX_REMINDERS} lembretes marcados. Apague um para marcar outro.`,
    fallback
  )
}

