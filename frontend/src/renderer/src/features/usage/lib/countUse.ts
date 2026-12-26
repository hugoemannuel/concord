import type { AppFeature } from './usageFeatures'

// Único ponto para contar um uso que nenhum store mostra (ex.: abrir um plugin).
// O que dá para ver num store fica em usageSignals.ts, sem tocar na tela.

let sink: ((feature: AppFeature) => void) | null = null

/** Liga (login de conta) ou desliga (null) a contagem. */
export function setUsageSink(next: ((feature: AppFeature) => void) | null): void {
  sink = next
}

/** Conta um uso. Sem conta logada, não faz nada. */
export function countUse(feature: AppFeature): void {
  sink?.(feature)
}
