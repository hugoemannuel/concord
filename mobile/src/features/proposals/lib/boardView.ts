import { colors } from '../../../shared/theme/tokens'
import type { Proposal, ProposalStatus } from '../api/proposals'
import { BOARD_COLUMNS, REJECTED_COLUMN, sortColumn } from './proposals'

// O que o quadro do celular mostra: uma coluna por página, trocada pelas abas ou arrastando para o lado.

/** Cor da bolinha de cada coluna. */
export const COLUMN_TONE: Record<ProposalStatus, string> = {
  voting: colors.textWarning,
  proposed: colors.textBrand,
  in_progress: colors.textLink,
  done: colors.textPositive,
  rejected: colors.textDanger
}

export interface BoardColumnView {
  status: ProposalStatus
  title: string
  hint: string
  cards: Proposal[]
}

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Todas as palavras da busca aparecem no título, na descrição ou no nome de quem propôs. */
export function matchesSearch(p: Pick<Proposal, 'title' | 'description' | 'author_name'>, query: string): boolean {
  const text = plain(`${p.title} ${p.description} ${p.author_name}`)
  return plain(query).split(/\s+/).every((word) => text.includes(word))
}

/** As colunas na ordem do quadro ("Recusada" só quando pedida), com os cards já filtrados e ordenados. */
export function boardColumns(proposals: Proposal[], query: string, showRejected: boolean): BoardColumnView[] {
  const found = query.trim() ? proposals.filter((p) => matchesSearch(p, query.trim())) : proposals
  const columns = showRejected ? [...BOARD_COLUMNS, REJECTED_COLUMN] : BOARD_COLUMNS
  return columns.map((c) => ({ ...c, cards: sortColumn(found.filter((p) => p.status === c.status), c.status) }))
}

const MIN_COLUMN = 340

/** Quantas colunas cabem lado a lado: uma no celular, duas ou mais no tablet. */
export const columnsPerPage = (width: number, count: number): number => Math.max(1, Math.min(count, Math.floor(width / MIN_COLUMN)))

/** A coluna ativa quando o quadro para de rolar: a escolhida, se ficou na tela; senão a primeira que aparece. */
export function settledIndex(current: number, offset: number, columnWidth: number, perPage: number): number {
  const first = Math.round(offset / columnWidth)
  return current >= first && current < first + perPage ? current : first
}

/** O nome da coluna de um status. */
export const columnTitle = (status: ProposalStatus): string => [...BOARD_COLUMNS, REJECTED_COLUMN].find((c) => c.status === status)?.title ?? status
