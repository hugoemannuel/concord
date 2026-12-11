/** Regras e textos da campanha de apoio (os do servidor: internal/apoio). */

export const MIN_CENTS = 200
export const MAX_CENTS = 100000
export const AMOUNTS_CENTS = [500, 1000, 2500, 5000]

/**
 * Valor digitado em "Outro", em centavos: aceita "12", "12,50", "R$ 12,50",
 * "12.5" e "1.000". Fora de R$ 2 a R$ 1.000 (ou ilegível) dá null.
 */
export function parseAmount(text: string): number | null {
  let clean = text.replace(/r\$/i, '').replace(/\s/g, '')
  if (!/^\d[\d.,]*$/.test(clean)) return null
  if (clean.includes(',')) clean = clean.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) clean = clean.replace(/\./g, '')
  const value = Number(clean)
  if (!Number.isFinite(value)) return null
  const cents = Math.round(value * 100)
  return cents >= MIN_CENTS && cents <= MAX_CENTS ? cents : null
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 2500 → "R$ 25,00" (com espaço comum, não o duro do Intl). */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100).replace(/\s/g, ' ')
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Dias até o fim, para cima; 0 quando já passou. */
export function daysLeft(endsAt: string, now: Date): number {
  const ms = new Date(endsAt).getTime() - now.getTime()
  return ms <= 0 ? 0 : Math.ceil(ms / DAY_MS)
}

const DEADLINE = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Sao_Paulo'
})

/** "31/12 às 23h59", no horário de Brasília. */
export function deadlineLabel(iso: string): string {
  const parts = Object.fromEntries(DEADLINE.formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
  return `${parts.day}/${parts.month} às ${parts.hour}h${parts.minute}`
}

const BLOCKED: Record<string, string> = {
  email: 'Confirme seu e-mail para apoiar',
  guest: 'Crie sua conta para apoiar',
  bot: 'Bots não apoiam'
}

export function blockedLabel(blocked: string): string | null {
  return BLOCKED[blocked] ?? null
}

export function positionLabel(position: number): string {
  return position > 0 ? `Você está em ${position}º` : 'Você ainda não apoiou nesta campanha'
}

const ERRORS: Record<string, string> = {
  too_many_pending: 'Você já tem 3 Pix esperando pagamento. Pague um ou espere eles vencerem.',
  invalid_amount: 'Escolha um valor entre R$ 2 e R$ 1.000.',
  not_eligible: 'Sua conta ainda não pode apoiar.',
  closed: 'A campanha já fechou.',
  disabled: 'A campanha não está aberta.'
}

export function errorMessage(code: string | undefined): string {
  return (code && ERRORS[code]) || 'Não deu para gerar o Pix agora. Tente de novo em instantes.'
}

export const EXPIRED_MESSAGE = 'O Pix venceu. Gere outro para apoiar.'
