import type { ApmUrl, ApmView } from './apmUrl'

/** O que toda visão recebe da aba. */
export interface ApmViewProps {
  url: ApmUrl
  /** Sobe a cada atualização: refaz as buscas. */
  version: number
  onRetry: () => void
  /** Muda busca, filtro ou ordem (sem empilhar no histórico). */
  onFilter: (patch: Partial<ApmUrl>) => void
  /** Abre um item de qualquer visão; item vazio volta à lista. */
  onOpen: (view: ApmView, item: string) => void
}
