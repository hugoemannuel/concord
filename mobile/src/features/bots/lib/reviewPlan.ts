// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/reviewPlan.ts): mantenha os dois iguais.
import type { Bot, PublicBot } from '../api/bots'
import { permissionLines } from './botPermissions'

/** O que o time precisa olhar antes de aprovar, em avisos curtos. */
export function reviewNotes(bot: PublicBot | Bot): string[] {
  const notes: string[] = []
  if (bot.reads_messages) notes.push('Lê todas as mensagens')
  for (const line of permissionLines(bot.default_permissions)) {
    if (line.strong) notes.push(`Pede ${line.label}`)
  }
  if ('interactions_url' in bot && bot.interactions_url) notes.push('Recebe os comandos num endereço de fora')
  return notes
}

/** Texto do card da área do time; null enquanto não carregou. */
export function reviewStat(pending: number | null): string | null {
  if (pending === null) return null
  if (pending === 0) return 'Nenhum esperando'
  return pending === 1 ? '1 esperando' : `${pending} esperando`
}
