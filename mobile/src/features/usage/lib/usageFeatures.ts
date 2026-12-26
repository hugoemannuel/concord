// Funções que só o app do Android sabe se foram usadas (docs/adr/0137): as que têm sinal barato aqui. Lista
// fechada, igual às `Android: true` de backend/internal/usageobs/catalog.go; o servidor ignora o resto.
export const APP_FEATURES = ['camera', 'tema', 'tema_proprio', 'retrospectiva'] as const

export type AppFeature = (typeof APP_FEATURES)[number]
