// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/botErrors.ts): aqui o envio de imagem só diz o status.
import { showToast } from '../../../shared/store/toastStore'
import { PROFILE_IMAGE_ERRORS } from '../../profile/api/profileImages'
import { permissionError } from '../../servers/lib/permissions'

/** O que cada recusa do servidor quer dizer para quem está na tela. */
const MESSAGES: Record<string, string> = {
  bot_not_found: 'Este bot não existe mais ou é privado.',
  too_many_bots: 'Você já tem 10 bots, que é o limite. Apague um para criar outro.',
  server_bots_full: 'Este servidor já tem 25 bots, que é o limite.',
  invalid_name: 'O nome precisa ter de 1 a 32 letras visíveis.',
  reserved_name: 'Este nome é parecido demais com o de um bot da Salinha ou de alguém do time. Escolha outro.',
  invalid_description: 'A descrição pode ter até 400 letras.',
  invalid_profile: 'A bio ou a cor não vale. Confira e tente de novo.',
  invalid_url: 'O endereço precisa começar com https://.',
  listing_private: 'Deixe o bot público antes de pedir para entrar na vitrine.',
  listing_incomplete: 'Escreva uma descrição no perfil antes de pedir para entrar na vitrine.',
  invalid_transition: 'O estado do bot na vitrine já mudou. Recarregue e veja de novo.',
  invalid_note: 'Diga o motivo, em até 500 letras.',
  cannot_grant: 'Você não pode dar ao bot uma permissão que você não tem.',
  role_hierarchy: 'O cargo do bot está acima do seu. Peça a quem está acima dele.',
  banned: 'Este bot foi banido do servidor. Desfaça o banimento para ele voltar.',
  email_not_verified: 'Confirme o seu e-mail antes de criar um bot.'
}

const TOO_FAST = 'Você fez isso muitas vezes seguidas. Espere um pouco e tente de novo.'

/** Nunca o texto cru do servidor: o do código, o das permissões ou o genérico. */
export function botErrorText(err: unknown, fallback = 'Não deu certo agora. Tente de novo.'): string {
  const { code, status } = (err ?? {}) as { code?: unknown; status?: unknown }
  if (typeof code === 'string') return MESSAGES[code] ?? permissionError(code, fallback)
  if (status === 429) return TOO_FAST
  return PROFILE_IMAGE_ERRORS[Number(status)] ?? fallback
}

/** Roda a ação; se falhar, avisa. Diz se deu certo. */
export async function orToast(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action()
    return true
  } catch (err) {
    showToast(botErrorText(err), 'error')
    return false
  }
}
