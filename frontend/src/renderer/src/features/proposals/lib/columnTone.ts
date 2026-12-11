import type { ProposalStatus } from '../api/proposals'

/** Cor da bolinha de cada coluna (usada com bg-current): tokens de texto do tema. */
export const COLUMN_TONE: Record<ProposalStatus, string> = {
  voting: 'text-warning',
  proposed: 'text-brand',
  in_progress: 'text-link',
  done: 'text-success',
  rejected: 'text-danger'
}
