// Cópia adaptada do desktop (frontend/src/renderer/src/features/webhooks/lib/webhookErrors.ts).
import { showToast } from '../../../shared/store/toastStore'
import { PROFILE_IMAGE_ERRORS } from '../../profile/api/profileImages'
import { permissionError } from '../../servers/lib/permissions'

const MESSAGES: Record<string, string> = {
  webhook_not_found: 'Este webhook não existe mais.',
  webhook_channel: 'Webhook só funciona em canal de texto comum deste servidor.',
  webhook_limit: 'Este canal já tem 15 webhooks, que é o limite.',
  invalid_name: 'O nome precisa ter de 1 a 64 letras.'
}
const TOO_FAST = 'Muitas vezes seguidas. Espere um pouco e tente de novo.'
const GENERIC = 'Não deu certo agora. Tente de novo.'

export function webhookErrorText(err: unknown): string {
  const { code, status } = (err ?? {}) as { code?: unknown; status?: unknown }
  if (status === 429) return TOO_FAST
  if (PROFILE_IMAGE_ERRORS[Number(status)]) return PROFILE_IMAGE_ERRORS[Number(status)]
  return typeof code === 'string' ? (MESSAGES[code] ?? permissionError(code, GENERIC)) : GENERIC
}

/** Roda a ação; se falhar, avisa. Diz se deu certo. */
export async function orWebhookToast(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action()
    return true
  } catch (err) {
    showToast(webhookErrorText(err), 'error')
    return false
  }
}
