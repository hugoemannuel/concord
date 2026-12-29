import { request } from '../../../shared/api/client'

// Leitura do painel de erros (backend: internal/apperrors, docs/adr/0068; só devs). O envio é o errorReports.ts.
// Porte do desktop (frontend/src/renderer/src/features/errorReports/api/errorReports.ts).

export type ErrorTarget = 'desktop' | 'web' | 'android'
export type ErrorSource = 'renderer' | 'main' | 'mobile' | 'backend'

export interface ErrorGroup {
  fingerprint: string
  source: ErrorSource
  kind: string
  message: string
  first_seen: string
  last_seen: string
  count: number
  users: number
  versions: string[]
  systems: string[]
  targets: ErrorTarget[]
  /** Todas as ocorrências (na retenção inteira) são da versão mais nova daquela origem. */
  new_in_version: boolean
}

export interface ErrorGroupsReport {
  from: string
  to: string
  /** Versões vistas na janela, da mais nova. */
  versions: string[]
  /** Mais pessoas primeiro, depois os mais recentes; até 200. */
  groups: ErrorGroup[]
}

export interface ErrorOccurrence {
  at: string
  username: string
  app_version: string
  os: string
  target: ErrorTarget
  screen: string
  in_call: boolean
  in_live: boolean
  count: number
}

export interface ErrorGroupDetail {
  group: ErrorGroup
  /** Pilha guardada (limpa). */
  stack: string
  /** Pilha traduzida pelos source maps, ou "" quando não deu. */
  translated: string
  screens: { screen: string; count: number }[]
  /** As 30 ocorrências mais novas. */
  recent: ErrorOccurrence[]
}

function query(params: Record<string, string | number>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== '') search.set(key, String(value))
  return search.toString()
}

/** Os grupos da janela (1 a 14 dias), com filtro de origem e versão opcionais. */
export function getErrorGroups(days: number, source: ErrorSource | '' = '', version = ''): Promise<ErrorGroupsReport> {
  return request<ErrorGroupsReport>(`/obs/errors?${query({ days, source, version })}`)
}

/** Um grupo; 404 se ele não aparece na janela. */
export function getErrorGroup(fingerprint: string, days: number): Promise<ErrorGroupDetail> {
  return request<ErrorGroupDetail>(`/obs/errors/${encodeURIComponent(fingerprint)}?${query({ days })}`)
}
