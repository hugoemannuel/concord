// Cópia do desktop (frontend/src/renderer/src/features/cs2/lib/cs2.ts): mantenha os dois iguais.
/** Conta de CS2 informada (nickname da FACEIT) e textos de erro. Puro. */

/** O nickname aparado: 2 a 32 letras, números, - ou _; fora disso, null. */
export function parseNickname(raw: string): string | null {
  const nick = raw.trim()
  const n = [...nick].length
  if (n < 2 || n > 32 || !/^[\p{L}\p{N}_-]+$/u.test(nick)) return null
  return nick
}

const ERRORS: Record<string, string> = {
  invalid_nickname: 'Confira o nickname da FACEIT (letras, números, - ou _).',
  faceit_not_found: 'A FACEIT não achou esse nickname.',
  disabled: 'A integração com o CS2 está desligada no momento.',
  rate_limited: 'A FACEIT pediu uma pausa. Tente de novo em instantes.'
}

export function errorMessage(code?: string): string {
  return (code && ERRORS[code]) || 'Não deu para salvar agora. Tente de novo em instantes.'
}
