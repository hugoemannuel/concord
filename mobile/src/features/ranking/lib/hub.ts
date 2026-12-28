import type { Proposal } from '../../proposals/api/proposals'
import type { MyRank } from '../api/ranking'
import { myPositionText } from './ranking'

/** Dado ao vivo do card Propostas; nulo enquanto o quadro não carregou. */
export function proposalsStat(proposals: Pick<Proposal, 'status'>[], loaded: boolean): string | null {
  if (!loaded) return null
  const voting = proposals.filter((p) => p.status === 'voting').length
  if (voting === 0) return 'Nenhuma em votação'
  return voting === 1 ? '1 em votação' : `${voting} em votação`
}

/** Dado ao vivo do card Rank global; nulo enquanto o ranking não carregou. */
export function rankStat(loaded: boolean, me: MyRank | null): string | null {
  return loaded ? myPositionText(me) : null
}
