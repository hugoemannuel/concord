import ApoioAnnouncement from '../../apoio/components/ApoioAnnouncement'
import CobbleverseAnnouncement from '../../gameservers/components/CobbleverseAnnouncement'
import GameServersAnnouncement from '../../gameservers/components/GameServersAnnouncement'
import McpAnnouncement, { MCP_ANNOUNCEMENT_ID } from '../../mcp/components/McpAnnouncement'
import ServerRankingAnnouncement from '../../ranking/components/ServerRankingAnnouncement'
import RetrospectivaAnnouncement from '../../retrospectiva/components/RetrospectivaAnnouncement'
import SalinhasEmJogoAnnouncement, { SALINHAS_ANNOUNCEMENT_ID } from '../../salinhasEmJogo/components/SalinhasEmJogoAnnouncement'
import NatalAnnouncement from '../../seasonal/components/NatalAnnouncement'
import { NATAL_ANNOUNCEMENT_ID } from '../../seasonal/lib/natalAnnouncement'
import type { Announcement } from './types'

/**
 * Anúncios de novidade que abrem uma vez por aparelho, na ordem da lista
 * (ADR 0092). Aparecem só quando não há atualização obrigatória nem Novidades
 * na tela (vaga `idle` do ReleaseGate).
 *
 * Para lançar outro: crie o conteúdo na pasta da feature (um componente que
 * recebe AnnouncementContentProps e desenha o próprio Modal) e acrescente
 * `{ id, news, Content }` no fim da lista, com um id novo. `news` é o dia em que
 * a novidade vai ao ar: quem criar a conta a partir dele não vê o anúncio. Deixe
 * sem `news` só o que toda conta nova também precisa ver. Tirar um anúncio antigo
 * da lista é seguro: o visto gravado só deixa de ser usado.
 *
 * O do tema de Natal vem primeiro de propósito: o tema já chega ligado, e a
 * pessoa que já usava o app precisa saber disso (e poder desabilitar) antes de
 * qualquer outra novidade (ADR 0101). A retrospectiva vem logo depois porque só
 * fica aberta por alguns dias (ADR 0125); cada ano usa um id novo.
 */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: NATAL_ANNOUNCEMENT_ID,
    news: '2026-12-15',
    Content: NatalAnnouncement,
    available: (ctx) => ctx.natalOn === true
  },
  {
    id: 'retrospectiva-2026',
    // Não é o dia em que abre (28/12), e sim o desta regra: quem já tinha conta recebe o convite.
    news: '2026-12-27',
    Content: RetrospectivaAnnouncement,
    available: (ctx) => ctx.retrospectivaOpen === true
  },
  { id: 'rank-global-servidores', news: '2026-12-10', Content: ServerRankingAnnouncement },
  { id: 'campanha-apoio-coracao', Content: ApoioAnnouncement, available: (ctx) => ctx.apoioOpen },
  { id: 'servidores-de-jogos', Content: GameServersAnnouncement },
  { id: 'cobbleverse-da-salinha', news: '2026-12-13', Content: CobbleverseAnnouncement },
  // O v1 ('salinhas-em-jogo') foi trocado pelo v2 com o como usar; nunca reaproveite o id antigo.
  { id: SALINHAS_ANNOUNCEMENT_ID, Content: SalinhasEmJogoAnnouncement },
  // Sem `news` de propósito: conta nova também vê (decisão do dono).
  { id: MCP_ANNOUNCEMENT_ID, Content: McpAnnouncement }
]
