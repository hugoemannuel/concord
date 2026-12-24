// Cópia do desktop (frontend/src/renderer/src/features/profile/lib/decorationCatalog.ts): mantenha os dois iguais.
import {
  DECORATION_CATEGORIES,
  DECORATION_PRESETS,
  type DecorationCategoryId,
  type DecorationPreset
} from './decorationPresets'

export { DECORATION_CATEGORIES, DECORATION_PRESETS }
export type { DecorationCategory, DecorationCategoryId, DecorationPreset } from './decorationPresets'

export const DECORATION_NONE_ID = 'none'
export const DECORATION_VERSION = '5'

export type DecorationFilter = 'all' | 'animated' | DecorationCategoryId

const BY_ID = new Map<string, DecorationPreset>(DECORATION_PRESETS.map((p) => [p.id, p]))

/** Busca um preset pelo ID (null/undefined/"none"/desconhecido -> undefined). */
export function decorationById(id: string | null | undefined): DecorationPreset | undefined {
  if (!id || id === DECORATION_NONE_ID) return undefined
  return BY_ID.get(id)
}

/** URL relativa da moldura (animada ou estática) servida pelo backend. */
export function decorationUrl(id: string | null | undefined): string | null {
  const preset = decorationById(id)
  if (!preset) return null
  const asset = preset.animated ? `a_${preset.id}` : preset.id
  return `/api/decorations/${asset}?v=${DECORATION_VERSION}`
}

/** URL sempre estática da moldura (usada no repouso de listas e tiles). */
export function decorationStillUrl(id: string | null | undefined): string | null {
  const preset = decorationById(id)
  if (!preset) return null
  const asset = preset.animated ? `a_${preset.id}/static` : preset.id
  return `/api/decorations/${asset}?v=${DECORATION_VERSION}`
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function matchesQuery(preset: DecorationPreset, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true
  const catLabel = DECORATION_CATEGORIES.find((c) => c.id === preset.category)?.label ?? ''
  const hay = normalizeText(
    `${preset.name} ${preset.description} ${catLabel} ${preset.tags.join(' ')}`
  )
  return hay.includes(normalizedQuery)
}

/** Filtra presets por categoria/tipo e texto de busca (sem acentos). */
export function filterDecorations(
  query: string,
  filter: DecorationFilter = 'all'
): DecorationPreset[] {
  const q = normalizeText(query)
  return DECORATION_PRESETS.filter((preset) => {
    if (filter === 'animated' && !preset.animated) return false
    if (filter !== 'all' && filter !== 'animated' && preset.category !== filter) return false
    return matchesQuery(preset, q)
  })
}

export interface DecorationGroup {
  category: DecorationCategoryId
  label: string
  items: DecorationPreset[]
}

/** Agrupa os presets filtrados preservando a ordem oficial das categorias. */
export function groupDecorationsByCategory(presets: readonly DecorationPreset[]): DecorationGroup[] {
  const groups: DecorationGroup[] = []
  for (const cat of DECORATION_CATEGORIES) {
    const items = presets.filter((p) => p.category === cat.id)
    if (items.length > 0) {
      groups.push({ category: cat.id, label: cat.label, items })
    }
  }
  return groups
}

/** Sorteia um preset diferente do atual para o botão "Surpreenda-me". */
export function surpriseDecoration(
  currentId: string | null | undefined,
  random: () => number = Math.random
): DecorationPreset {
  const pool = DECORATION_PRESETS.filter((p) => p.id !== currentId)
  const list = pool.length > 0 ? pool : DECORATION_PRESETS
  const index = Math.min(list.length - 1, Math.floor(random() * list.length))
  return list[index]
}
