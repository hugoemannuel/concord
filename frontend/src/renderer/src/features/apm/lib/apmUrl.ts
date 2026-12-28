// O estado da aba Desempenho na URL: o link copiado abre a mesma tela, no mesmo
// período, com os mesmos filtros. Puro.
import type { ApmRange } from '../api/apmTypes'
import { APM_RANGES } from './apmFormat'

export type ApmView = 'geral' | 'rotas' | 'consultas' | 'telas'

export const APM_VIEWS: { id: ApmView; label: string }[] = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'rotas', label: 'Rotas' },
  { id: 'consultas', label: 'Consultas ao banco' },
  { id: 'telas', label: 'Telas do app' }
]

export interface ApmZoom {
  from: string
  to: string
}

export interface ApmUrl {
  view: ApmView
  range: ApmRange
  /** O trecho escolhido na linha do tempo. */
  zoom: ApmZoom | null
  /** A rota, a consulta ou a tela aberta (conforme a visão). */
  item: string
  search: string
  /** Filtro rápido da tabela de rotas (ver routeFilters). */
  only: string
  method: string
  /** "coluna.asc" ou "coluna.desc"; vazio = a ordem padrão da tabela. */
  sort: string
}

const DEFAULT_RANGE: ApmRange = '6h'

/** O nome do item aberto na URL e na API, por visão. */
const ITEM_PARAM: Record<ApmView, { url: string; api: string } | null> = {
  geral: null,
  rotas: { url: 'rota', api: 'route' },
  consultas: { url: 'consulta', api: 'id' },
  telas: { url: 'tela', api: 'screen' }
}

const TEXT_PARAMS = [
  ['search', 'busca'],
  ['only', 'filtro'],
  ['method', 'metodo'],
  ['sort', 'ordem']
] as const

function readZoom(from: string | null, to: string | null): ApmZoom | null {
  const start = Date.parse(from ?? '')
  const end = Date.parse(to ?? '')
  return start < end ? { from: isoMinute(start), to: isoMinute(end) } : null
}

/** ISO sem os milissegundos (mais curto na URL; a API lê RFC 3339). */
export const isoMinute = (ms: number): string => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z')

export function readApmUrl(params: URLSearchParams): ApmUrl {
  const view = APM_VIEWS.find((v) => v.id === params.get('ver'))?.id ?? 'geral'
  const itemParam = ITEM_PARAM[view]
  const text = (name: string): string => params.get(name) ?? ''
  return {
    view,
    range: APM_RANGES.find((r) => r.key === params.get('periodo'))?.key ?? DEFAULT_RANGE,
    zoom: readZoom(params.get('de'), params.get('ate')),
    item: itemParam ? text(itemParam.url) : '',
    search: text('busca'),
    only: text('filtro'),
    method: text('metodo'),
    sort: text('ordem')
  }
}

/** O que é padrão fica de fora: a URL só diz o que a pessoa mudou. */
export function writeApmUrl(url: ApmUrl): URLSearchParams {
  const params = new URLSearchParams()
  const put = (name: string, value: string | undefined): void => {
    if (value) params.set(name, value)
  }
  put('ver', url.view === 'geral' ? '' : url.view)
  put('periodo', url.range === DEFAULT_RANGE ? '' : url.range)
  put('de', url.zoom?.from)
  put('ate', url.zoom?.to)
  const itemParam = ITEM_PARAM[url.view]
  if (itemParam) put(itemParam.url, url.item)
  for (const [key, name] of TEXT_PARAMS) put(name, url[key])
  return params
}

/** Troca de visão: o período e o trecho ficam; item e filtros são da outra tela. */
export function openView(url: ApmUrl, view: ApmView, item = ''): ApmUrl {
  return { ...url, view, item, search: '', only: '', method: '', sort: '' }
}

/** Período novo desfaz o trecho escolhido no antigo. */
export const withRange = (url: ApmUrl, range: ApmRange): ApmUrl => ({ ...url, range, zoom: null })

/** O período da API. O item aberto vai em itemQuery. */
export function windowQuery({ range, zoom }: Pick<ApmUrl, 'range' | 'zoom'>): string {
  return new URLSearchParams({ range, ...zoom }).toString()
}

/** Período + item aberto; null sem nada aberto. */
export function itemQuery(url: ApmUrl): string | null {
  const itemParam = ITEM_PARAM[url.view]
  if (!itemParam || !url.item) return null
  return `${windowQuery(url)}&${new URLSearchParams({ [itemParam.api]: url.item }).toString()}`
}
