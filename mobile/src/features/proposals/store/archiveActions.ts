import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast, showToastAction } from '../../../shared/store/toastStore'
import type { ArchivableStatus } from '../api/archive'
import { archivedToast } from '../lib/archive'
import { useArchivedProposalStore } from './archivedProposalStore'

// Porte do desktop (features/proposals/store/archiveActions.ts).

/** Roda a ação; se falhar, avisa e devolve null. */
async function orWarn<T>(action: Promise<T>, fallback: string): Promise<{ value: T } | null> {
  try {
    return { value: await action }
  } catch (err) {
    showToast(errorMessage(err, fallback), 'error')
    return null
  }
}

/** Devolve o card ao quadro, avisando o resultado. */
export async function unarchiveWithToast(id: string): Promise<boolean> {
  const done = await orWarn(useArchivedProposalStore.getState().unarchive(id), 'Não foi possível desarquivar a proposta.')
  if (done) showToast('Proposta devolvida ao quadro')
  return done !== null
}

/** Arquiva um card; o aviso traz "Desfazer" (desarquiva na hora). */
export async function archiveWithUndo(id: string): Promise<boolean> {
  const done = await orWarn(useArchivedProposalStore.getState().archive(id), 'Não foi possível arquivar a proposta.')
  if (done) showToastAction(archivedToast(1), { label: 'Desfazer', run: () => void unarchiveWithToast(id) })
  return done !== null
}

/** Arquiva todas as concluídas (ou recusadas) de uma vez. */
export async function archiveAllWithToast(status: ArchivableStatus): Promise<boolean> {
  const done = await orWarn(useArchivedProposalStore.getState().archiveAll(status), 'Não foi possível arquivar as propostas.')
  if (done) showToast(done.value === 0 ? 'Nada para arquivar' : archivedToast(done.value))
  return done !== null
}
