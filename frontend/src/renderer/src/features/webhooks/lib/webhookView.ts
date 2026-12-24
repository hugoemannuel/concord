import { nameCharsError } from '../../profile/lib/nameChars'
import { charCount } from '../../profile/lib/profileValidation'
import type { Channel } from '../../servers/api/channels'
import type { Webhook } from '../api/webhooks'

export const MAX_WEBHOOK_NAME = 64

/** O endereço completo, com o segredo. */
export const webhookUrl = (webhook: Webhook, origin: string): string => origin + webhook.path

/** Para mostrar na tela: quem copia leva o endereço inteiro. */
export const webhookUrlHidden = (webhook: Webhook, origin: string): string =>
  // design-allow: máscara do segredo, não é ícone
  webhookUrl(webhook, origin).replace(webhook.token, '••••••••')

/** Só aspas duplas: a mesma linha roda no Terminal, no bash e no Prompt do Windows. */
export function curlExample(url: string): string {
  return `curl -H "Content-Type: application/json" -d "{\\"content\\": \\"Oi, turma!\\"}" "${url}"`
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000]
]
const relative = new Intl.RelativeTimeFormat('pt-BR')

function lastUse(at: string | null, now: number): string {
  if (!at) return 'Nunca usado'
  const ago = now - Date.parse(at)
  const step = STEPS.find(([, ms]) => ago >= ms)
  return step ? `Usado ${relative.format(-Math.floor(ago / step[1]), step[0])}` : 'Usado agora há pouco'
}

/** "#geral · Criado por Bia · Usado há 2 dias". */
export function webhookLine(webhook: Webhook, channels: { id: string; name: string }[], now: number): string {
  const channel = channels.find((c) => c.id === webhook.channel_id)
  const parts = [channel ? `#${channel.name}` : 'canal apagado']
  if (webhook.created_by) parts.push(`Criado por ${webhook.created_by.display_name}`)
  return [...parts, lastUse(webhook.last_used_at, now)].join(' · ')
}

/** Os canais que aceitam webhook: texto comum, fora os fixos e os de evento. */
export function webhookChannels(channels: Channel[]): Channel[] {
  return channels.filter((c) => c.type === 'text' && !c.is_system && !c.managed)
}

export function webhookNameError(raw: string): string | null {
  const name = raw.trim()
  if (!name) return 'Dê um nome ao webhook.'
  if (charCount(name) > MAX_WEBHOOK_NAME) return `Até ${MAX_WEBHOOK_NAME} letras.`
  return nameCharsError(name) ? 'Sem caracteres invisíveis.' : null
}
