/** A mensagem do servidor (em minúscula, como os erros do Go) pronta para a tela. */
export function errorText(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message.trim() : ''
  if (!msg) return fallback
  const sentence = msg.charAt(0).toUpperCase() + msg.slice(1)
  return /[.!?…]$/.test(sentence) ? sentence : `${sentence}.`
}
