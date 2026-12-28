// As visões da aba Desempenho e o que cada pedido manda à API. Puro.
// Porte do desktop (frontend/src/renderer/src/features/apm/lib/apmUrl.ts): aqui o item aberto é outra
// tela, e o período se escolhe numa lista (sem o zoom num trecho).
import type { ApmRange } from '../api/apmTypes'
import { APM_RANGES } from './apmFormat'

export type ApmView = 'geral' | 'rotas' | 'consultas' | 'telas'
/** As visões que têm um item para abrir. */
export type ApmItemView = Exclude<ApmView, 'geral'>

export const APM_VIEWS: { id: ApmView; label: string }[] = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'rotas', label: 'Rotas' },
  { id: 'consultas', label: 'Consultas ao banco' },
  { id: 'telas', label: 'Telas do app' }
]

export const DEFAULT_RANGE: ApmRange = '6h'

/** O nome do item aberto na API, por visão. */
const ITEM_PARAM: Record<ApmItemView, string> = { rotas: 'route', consultas: 'id', telas: 'screen' }

/** O período do endereço da tela; desconhecido cai no padrão. */
export const rangeIn = (raw: string | undefined): ApmRange => APM_RANGES.find((r) => r.key === raw)?.key ?? DEFAULT_RANGE

export const windowQuery = (range: ApmRange): string => `range=${range}`

export const itemQuery = (view: ApmItemView, range: ApmRange, item: string): string => `${windowQuery(range)}&${ITEM_PARAM[view]}=${encodeURIComponent(item)}`
