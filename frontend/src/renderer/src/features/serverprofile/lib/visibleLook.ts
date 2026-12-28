import type { ServerCard } from '../api/serverProfile'

/** O nome e a imagem de um servidor, como a pessoa os viu. */
export interface ServerLook {
  name: string
  iconUrl?: string | null
}

/**
 * O que a pessoa vê do servidor aberto: o cartão ou, com o perfil privado, o que o
 * rank já mostrava. null: não vê nada dele (e não há o que denunciar).
 */
export function visibleLook(card: ServerCard, listed: ServerLook | null): ServerLook | null {
  return card.locked || !card.name ? listed : { name: card.name, iconUrl: card.icon_url }
}
