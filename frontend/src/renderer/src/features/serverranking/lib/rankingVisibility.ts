import type { RankingVisibility } from '../api/rankingVisibility'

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

export interface VisibilityPreview {
  serverName: string
  iconUrl: string | null
  level: number
  xp: number
}

/** O que a prévia mostra; nível ainda não carregado vale nível 1 e 0 XP. */
export function previewOf(
  server: { name: string; icon_url?: string | null },
  progress: { level: number; xp: number } | undefined
): VisibilityPreview {
  return {
    serverName: server.name,
    iconUrl: server.icon_url ?? null,
    level: progress?.level ?? 1,
    xp: progress?.xp ?? 0
  }
}
