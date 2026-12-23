import ApoioAnnouncement from '../../apoio/components/ApoioAnnouncement'
import CobbleverseAnnouncement from '../../gameservers/components/CobbleverseAnnouncement'
import GameServersAnnouncement from '../../gameservers/components/GameServersAnnouncement'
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
 * `{ id, Content }` no fim da lista, com um id novo. Tirar um anúncio antigo da
 * lista é seguro: o visto gravado só deixa de ser usado.
 *
 * O do tema de Natal vem primeiro de propósito: o tema já chega ligado, e a
 * pessoa precisa saber disso (e poder desabilitar) antes de qualquer outra
 * novidade (ADR 0101). A retrospectiva vem logo depois porque só fica aberta por
 * alguns dias (ADR 0125); cada ano usa um id novo.
 */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  { id: NATAL_ANNOUNCEMENT_ID, Content: NatalAnnouncement, available: (ctx) => ctx.natalOn === true },
  {
    id: 'retrospectiva-2026',
    Content: RetrospectivaAnnouncement,
    available: (ctx) => ctx.retrospectivaOpen === true
  },
  { id: 'rank-global-servidores', Content: ServerRankingAnnouncement },
  { id: 'campanha-apoio-coracao', Content: ApoioAnnouncement, available: (ctx) => ctx.apoioOpen },
  { id: 'servidores-de-jogos', Content: GameServersAnnouncement },
  { id: 'cobbleverse-da-salinha', Content: CobbleverseAnnouncement },
  // O v1 ('salinhas-em-jogo') foi trocado pelo v2 com o como usar; nunca reaproveite o id antigo.
  { id: SALINHAS_ANNOUNCEMENT_ID, Content: SalinhasEmJogoAnnouncement }
]
