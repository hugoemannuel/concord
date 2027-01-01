import { PHONE_ACTIVITY_ANNOUNCEMENT_ID, PhoneActivityAnnouncement } from '../../activity/components/PhoneActivityAnnouncement'
import { ApoioAnnouncement } from '../../apoio/components/ApoioAnnouncement'
import { CobbleverseAnnouncement } from '../../gameservers/components/CobbleverseAnnouncement'
import { GameServersAnnouncement } from '../../gameservers/components/GameServersAnnouncement'
import { MCP_ANNOUNCEMENT_ID, McpAnnouncement } from '../../mcp/components/McpAnnouncement'
import { ServerRankingAnnouncement } from '../../ranking/components/ServerRankingAnnouncement'
import { RetrospectivaAnnouncement } from '../../retrospectiva/components/RetrospectivaAnnouncement'
import { SALINHAS_ANNOUNCEMENT_ID, SalinhasEmJogoAnnouncement } from '../../salinhasEmJogo/components/SalinhasEmJogoAnnouncement'
import { NATAL_ANNOUNCEMENT_ID, NatalAnnouncement } from '../../seasonal/components/NatalAnnouncement'
import type { Announcement } from './types'

/**
 * Anúncios de novidade que abrem uma vez por aparelho, na ordem da lista
 * (ADR 0092, mesmo desenho do desktop). Para lançar outro: crie o conteúdo na
 * pasta da feature e acrescente `{ id, Content, news }` no fim, com um id novo e
 * `news` no dia do lançamento ("AAAA-MM-DD", Brasília): quem criar a conta nesse
 * dia ou depois já encontra a novidade pronta e nunca vê o anúncio. Só deixe sem
 * `news` o que toda conta nova também precisa ver ao chegar.
 */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  // Antes de todos, para conta nova também e uma vez por conta: enquanto não for respondido, a conta não mostra nada (ADR 0164).
  { id: PHONE_ACTIVITY_ANNOUNCEMENT_ID, Content: PhoneActivityAnnouncement, available: (ctx) => Boolean(ctx.phoneActivity), ownSeen: true },
  // Logo depois: o tema já chega ligado, e quem já usava o app precisa saber disso e poder desabilitar (ADR 0101).
  { id: NATAL_ANNOUNCEMENT_ID, Content: NatalAnnouncement, available: (ctx) => ctx.natalOn, news: '2026-12-15' },
  // Em seguida: só fica aberta por alguns dias. Cada ano usa um id novo.
  { id: 'retrospectiva-2026', Content: RetrospectivaAnnouncement, available: (ctx) => ctx.retrospectivaOpen, news: '2026-12-27' },
  { id: 'rank-global-servidores', Content: ServerRankingAnnouncement, news: '2026-12-10' },
  { id: 'campanha-apoio-coracao', Content: ApoioAnnouncement, available: (ctx) => ctx.apoioOpen },
  { id: 'servidores-de-jogos', Content: GameServersAnnouncement },
  { id: 'cobbleverse-da-salinha', Content: CobbleverseAnnouncement, news: '2026-12-13' },
  { id: SALINHAS_ANNOUNCEMENT_ID, Content: SalinhasEmJogoAnnouncement },
  // Sem `news` de propósito: conta nova também vê (decisão do dono).
  { id: MCP_ANNOUNCEMENT_ID, Content: McpAnnouncement }
]
