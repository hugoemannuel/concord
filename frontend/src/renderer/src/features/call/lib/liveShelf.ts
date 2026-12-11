import type { ScreenEntry } from './screenWatch'

// Onde cada live aparece no palco com várias lives. Puro.

/**
 * No palco ficam só as lives que estou assistindo (a minha conta); as outras
 * vão para a faixa de baixo como cartão pequeno. Se não assisto nenhuma e não
 * há câmera no palco, todas ficam grandes (é o que há para ver).
 */
export function splitStageScreens(
  screens: ScreenEntry[],
  hasCameras: boolean
): { stage: ScreenEntry[]; shelf: ScreenEntry[] } {
  const watched = screens.filter((s) => s.watching)
  if (watched.length === 0 && !hasCameras) return { stage: screens, shelf: [] }
  return { stage: watched, shelf: screens.filter((s) => !s.watching) }
}

/** Lives dos outros: quantas estou assistindo e quantas existem. */
export function liveCounts(screens: ScreenEntry[]): { watched: number; total: number } {
  const others = screens.filter((s) => !s.local)
  return { watched: others.filter((s) => s.watching).length, total: others.length }
}
