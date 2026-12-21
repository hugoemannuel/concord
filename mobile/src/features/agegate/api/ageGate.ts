// Cópia do desktop (frontend/src/renderer/src/features/agegate/api/ageGate.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** none: não confirmou; underage: a data cadastrada diz menos de 18; waiting: trocou a data há pouco. */
export type AgeGateStatus = 'none' | 'confirmed' | 'underage' | 'waiting'

/** A minha situação no aviso dos canais 18+ (a de mais ninguém o servidor conta). */
export interface AgeGateState {
  status: AgeGateStatus
  /** Quando dá para confirmar (só em `waiting`). */
  available_at?: string | null
}

const PATH = '/users/me/age-gate'

export const getAgeGate = (): Promise<AgeGateState> => request<AgeGateState>(PATH)

/** Declara ter 18 anos ou mais (uma vez, vale para todos os canais 18+). */
export const confirmAgeGate = (): Promise<AgeGateState> =>
  request<AgeGateState>(PATH, { method: 'PUT' })

export const undoAgeGate = (): Promise<AgeGateState> =>
  request<AgeGateState>(PATH, { method: 'DELETE' })
