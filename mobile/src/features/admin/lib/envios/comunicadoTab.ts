// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/envios/comunicadoTab.ts): mantenha os dois iguais.
import type {
  ComunicadoEnvio,
  ComunicadoInput,
  ComunicadoProgress,
  ComunicadosOverview
} from '../../api/envios/comunicados'
import { buildInput, type ComunicadoDraft } from './comunicado'

/** A confirmação aberta: todas as contas, a lista ou o repetido que o servidor pediu. */
export type PendingSend = 'all' | 'list' | 'repeat'

export interface ComunicadoTabView {
  /** Quantas contas "todas" alcança; null enquanto carrega. */
  accounts: number | null
  /** Há um envio em andamento que não é o desta tela. */
  sendingElsewhere: boolean
  history: ComunicadoEnvio[] | null
  sendingId: string | null
  /** O repetido pedido pelo servidor passa na frente da confirmação da tela. */
  pending: PendingSend | null
}

export function comunicadoTabView(
  overview: ComunicadosOverview | null,
  progress: ComunicadoProgress | null,
  sender: { busy: 'test' | 'send' | null; repeat: ComunicadoInput | null },
  pending: PendingSend | null
): ComunicadoTabView {
  return {
    accounts: overview ? overview.accounts : null,
    sendingElsewhere: sender.busy === null && progress !== null,
    history: overview ? overview.history : null,
    sendingId: progress ? progress.id : null,
    pending: sender.repeat ? 'repeat' : pending
  }
}

/** O pedido que sai ao confirmar: o repetido já vem pronto do servidor; o resto, do rascunho. */
export function confirmedInput(
  kind: PendingSend,
  repeat: ComunicadoInput | null,
  draft: ComunicadoDraft,
  accounts: number | null
): ComunicadoInput {
  if (kind === 'repeat' && repeat) return repeat
  return buildInput(draft, accounts ?? 0)
}
