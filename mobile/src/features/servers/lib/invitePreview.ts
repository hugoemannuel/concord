// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/invitePreview.ts): mantenha os dois iguais.
import { commonMessage, statusOf } from '../../auth/lib/loginError'

const numberFormat = new Intl.NumberFormat('pt-BR')

/** "1 membro", "54.301 membros". */
export function formatInviteCount(count: number, singular: string, plural: string): string {
  return `${numberFormat.format(count)} ${count === 1 ? singular : plural}`
}

/** Por que um convite não vale mais (404 com o code do servidor). */
const GONE_MESSAGES: Record<string, string> = {
  invite_expired: 'Este convite expirou. Peça um novo a quem te chamou.',
  invite_exhausted: 'Este convite já foi usado o máximo de vezes. Peça um novo a quem te chamou.'
}

/** Falha ao abrir ou aceitar o convite, pelo status (o texto do backend pode mudar). */
export function inviteErrorMessage(err: unknown): string {
  const status = statusOf(err)
  const code = (err as { code?: unknown } | null)?.code
  if (status === 404) return GONE_MESSAGES[String(code)] ?? 'Este convite é inválido ou expirou.'
  if (status === 403 && code === 'banned') return 'Você foi banido deste servidor.'
  if (status === 403 && code === 'email_not_verified') {
    return 'Confirme seu e-mail para entrar no servidor.'
  }
  return commonMessage(status) ?? 'Não foi possível abrir o convite.'
}
