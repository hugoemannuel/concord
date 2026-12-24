import { CobbleverseAnnouncement } from '../../gameservers/components/CobbleverseAnnouncement'
import { GameServersAnnouncement } from '../../gameservers/components/GameServersAnnouncement'
import { ServerRankingAnnouncement } from '../../ranking/components/ServerRankingAnnouncement'
import { RetrospectivaAnnouncement } from '../../retrospectiva/components/RetrospectivaAnnouncement'
import { SALINHAS_ANNOUNCEMENT_ID, SalinhasEmJogoAnnouncement } from '../../salinhasEmJogo/components/SalinhasEmJogoAnnouncement'
import type { Announcement } from './types'

/**
 * Anúncios de novidade que abrem uma vez por aparelho, na ordem da lista
 * (ADR 0092, mesmo desenho do desktop). Para lançar outro: crie o conteúdo na
 * pasta da feature e acrescente `{ id, Content }` no fim, com um id novo.
 */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  // Primeiro: só fica aberta por alguns dias. Cada ano usa um id novo.
  { id: 'retrospectiva-2026', Content: RetrospectivaAnnouncement, available: (ctx) => ctx.retrospectivaOpen },
  { id: 'rank-global-servidores', Content: ServerRankingAnnouncement },
  { id: 'servidores-de-jogos', Content: GameServersAnnouncement },
  { id: 'cobbleverse-da-salinha', Content: CobbleverseAnnouncement },
  { id: SALINHAS_ANNOUNCEMENT_ID, Content: SalinhasEmJogoAnnouncement }
]
