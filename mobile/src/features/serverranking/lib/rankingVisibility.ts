import type { RankingVisibility } from '../api/rankingVisibility'

// Cópia adaptada de frontend/.../features/serverranking/lib/rankingVisibility.ts (ADR 0021).

export const SAVE_ERROR = 'Não foi possível salvar. Tente de novo.'

/** Grava a opção; no erro volta ao valor de antes e avisa. Devolve o valor final. */
export async function saveVisibility(
  current: boolean,
  next: boolean,
  save: (show: boolean) => Promise<RankingVisibility>,
  onError: (message: string) => void
): Promise<boolean> {
  try {
    return (await save(next)).show
  } catch (err) {
    console.error('[rankingVisibility] save error:', err)
    onError(SAVE_ERROR)
    return current
  }
}
