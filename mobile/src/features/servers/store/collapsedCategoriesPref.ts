import { createServerPref } from './serverPref'

const NONE: string[] = []

/** As categorias recolhidas de cada pessoa em cada servidor. */
export const collapsedCategoriesPref = createServerPref('salinha-categorias-recolhidas-v1', NONE, (v): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string'))
