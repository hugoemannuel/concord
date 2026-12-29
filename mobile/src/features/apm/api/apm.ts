// Cópia do desktop (frontend/src/renderer/src/features/apm/api/apm.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import type {
  ApmSummary,
  AttentionItem,
  EndpointDetail,
  EndpointsOverview,
  QueriesOverview,
  QueryDetail,
  RenderDetail,
  RenderOverview
} from './apmTypes'

export type * from './apmTypes'

const BASE = '/admin/desempenho'

// `query` é o que vem de lib/apmUrl (apiQuery): período, trecho e o item aberto.

export const fetchSummary = (query: string): Promise<ApmSummary> =>
  request(`${BASE}/resumo?${query}`)

export const fetchAttention = (query: string): Promise<AttentionItem[]> =>
  request(`${BASE}/atencao?${query}`)

export const fetchEndpoints = (query: string): Promise<EndpointsOverview> =>
  request(`${BASE}/endpoints?${query}`)

export const fetchEndpointDetail = (query: string): Promise<EndpointDetail> =>
  request(`${BASE}/endpoints/detalhe?${query}`)

export const fetchQueries = (query: string): Promise<QueriesOverview> =>
  request(`${BASE}/consultas?${query}`)

export const fetchQueryDetail = (query: string): Promise<QueryDetail> =>
  request(`${BASE}/consultas/detalhe?${query}`)

export const fetchRenderOverview = (query: string): Promise<RenderOverview> =>
  request(`${BASE}/render?${query}`)

export const fetchRenderDetail = (query: string): Promise<RenderDetail> =>
  request(`${BASE}/render/detalhe?${query}`)
