import type { ReactNode } from 'react'
import type { ApmRange } from '../api/apmTypes'

/** O que toda visão recebe da aba. */
export interface ApmViewProps {
  range: ApmRange
  /** Sobe a cada atualização: refaz as buscas. */
  version: number
  onRetry: () => void
  /** O período, que rola junto com a visão. */
  top: ReactNode
}

/** O que recebe a tela de um item aberto. */
export interface ApmDetailProps {
  item: string
  range: ApmRange
}
