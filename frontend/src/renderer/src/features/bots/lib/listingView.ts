import type { Bot, BotListing, PublicBot } from '../api/bots'

// O estado do bot em palavras (etiqueta da lista e bloco da vitrine).

export interface BotStatus {
  label: string
  tone: string
}

const NEUTRAL = 'bg-fg/10 text-secondary'

const BY_LISTING: Partial<Record<BotListing, BotStatus>> = {
  pending: { label: 'Em análise', tone: 'bg-warning/15 text-warning' },
  approved: { label: 'Na vitrine', tone: 'bg-success/15 text-success' },
  rejected: { label: 'Recusado', tone: 'bg-danger/15 text-danger' }
}

export function botStatus(bot: Bot): BotStatus {
  if (bot.suspended) return { label: 'Parado', tone: 'bg-danger/15 text-danger' }
  return BY_LISTING[bot.listing] ?? { label: bot.visibility === 'public' ? 'Público' : 'Privado', tone: NEUTRAL }
}

/** O que falta para pedir a vitrine; null = pode pedir. */
export function listingBlock(bot: Bot): string | null {
  if (bot.visibility !== 'public') return 'Deixe o bot público para poder pedir.'
  if (!bot.description.trim()) return 'Escreva uma descrição na aba Perfil para poder pedir.'
  return null
}

export function serverCountText(count: number): string {
  if (count <= 0) return 'Em nenhum servidor ainda'
  return count === 1 ? 'Em 1 servidor' : `Em ${count} servidores`
}

/** "Criado por Bia · Em 3 servidores". */
export function botByline(bot: PublicBot): string {
  const owner = bot.owner ? `Criado por ${bot.owner.display_name}` : 'Sem dono'
  return `${owner} · ${serverCountText(bot.server_count)}`
}
