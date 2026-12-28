// Cópia do desktop (frontend/src/renderer/src/features/dota/lib/dota.ts): mantenha os dois iguais.
/** Conta do Dota 2 informada (Friend ID ou SteamID64) e textos de erro. Puro. */

/**
 * Friend ID (até 10 dígitos) ou SteamID64 (17 dígitos): o texto limpo;
 * fora disso, null. A faixa exata o servidor confere.
 */
export function parseDotaId(raw: string): string | null {
  const id = raw.trim()
  if (!/^\d{1,17}$/.test(id) || /^0+$/.test(id)) return null
  return id
}

const ERRORS: Record<string, string> = {
  invalid_id: 'Use o Friend ID do Dota (só números) ou o SteamID64.',
  dota_not_found: 'A OpenDota não achou essa conta.',
  disabled: 'A integração com o Dota 2 está desligada no momento.',
  rate_limited: 'A OpenDota pediu uma pausa. Tente de novo em instantes.'
}

export function errorMessage(code?: string): string {
  return (code && ERRORS[code]) || 'Não deu para salvar agora. Tente de novo em instantes.'
}
