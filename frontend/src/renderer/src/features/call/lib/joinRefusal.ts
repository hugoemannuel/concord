import { ApiError } from '../../../shared/api/client'

/** Motivos de não entrar que valem antes de sair da call atual (ADR 0111). */
const REFUSAL: Record<string, string> = {
  channel_full: 'Esse canal está cheio.',
  age_restricted: 'Este canal é para maiores de 18 anos. Abra o canal para confirmar sua idade.'
}

/** O texto da recusa, ou null: outro erro (rede, servidor antigo) não impede de tentar. */
export function joinRefusal(err: unknown): string | null {
  return err instanceof ApiError ? (REFUSAL[err.code ?? ''] ?? null) : null
}
