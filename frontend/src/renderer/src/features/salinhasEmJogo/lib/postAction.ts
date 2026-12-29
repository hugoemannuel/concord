import type { MatchView, Side } from '../api/salinhas'
import { cardAction, type Viewer } from './matches'

/** O botão do cartão no post do canal (canvas v2). */
export type PostAction =
  | { kind: 'join'; side?: Side; label: string }
  | { kind: 'accept'; serverId: string; label: string }
  | { kind: 'mine' }
  | { kind: 'needsManager' }
  | { kind: 'full' }
  | { kind: 'closed'; label: string }
  | { kind: 'none' }

/**
 * "Tô dentro" para quem é do servidor do lado; "Pegar a vaga" para quem vem
 * de fora; "Aceitar desafio pelo <servidor>" para quem gerencia o rival.
 * serverName acha o nome de um servidor de que a pessoa é membro.
 */
export function postAction(
  match: MatchView,
  viewer: Viewer,
  serverName: (id: string) => string
): PostAction {
  if (match.status !== 'open') {
    return {
      kind: 'closed',
      label: match.status === 'cancelled' ? 'Partida cancelada' : 'Partida encerrada'
    }
  }
  const action = cardAction(match, viewer)
  switch (action.kind) {
    case 'claim': {
      if (match.audience === 'server') return { kind: 'join', label: 'Entrar no time' }
      const outsider = match.kind === 'vagas' && !viewer.serverIds.includes(match.server.id)
      return { kind: 'join', side: action.side, label: outsider ? 'Pegar a vaga' : 'Tô dentro' }
    }
    case 'accept':
      return {
        kind: 'accept',
        serverId: action.serverId,
        label: `Aceitar desafio pelo ${serverName(action.serverId)}`
      }
    default:
      return action
  }
}
