import ApoioAnnouncement from '../../apoio/components/ApoioAnnouncement'
import CobbleverseAnnouncement from '../../gameservers/components/CobbleverseAnnouncement'
import GameServersAnnouncement from '../../gameservers/components/GameServersAnnouncement'
import ServerRankingAnnouncement from '../../ranking/components/ServerRankingAnnouncement'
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
 */
export const ANNOUNCEMENTS: readonly Announcement[] = [
  { id: 'rank-global-servidores', Content: ServerRankingAnnouncement },
  { id: 'campanha-apoio-coracao', Content: ApoioAnnouncement, available: (ctx) => ctx.apoioOpen },
  { id: 'servidores-de-jogos', Content: GameServersAnnouncement },
  { id: 'cobbleverse-da-salinha', Content: CobbleverseAnnouncement }
]
