// Área do time: as telas que só o time da Salinha vê. Os endereços são os mesmos do desktop
// (frontend/src/renderer/src/features/team/lib/teamArea.ts); a conta e o servidor abertos são telas próprias.
import type { Href } from 'expo-router'

export const TEAM_ROUTE = '/time' as Href
export const TEAM_REPORTS_ROUTE = '/time/denuncias' as Href
export const TEAM_PLUGINS_ROUTE = '/time/plugins' as Href
export const TEAM_BOTS_ROUTE = '/time/bots' as Href

/** Uma aba do painel do time; sem aba, a primeira. */
export const adminRoute = (tab?: string): Href => (tab ? `/admin/${tab}` : '/admin') as Href
export const accountRoute = (id: string): Href => `/admin/conta/${encodeURIComponent(id)}` as Href
export const serverRoute = (id: string): Href => `/admin/servidor/${encodeURIComponent(id)}` as Href
export const observabilityRoute = (tab?: string): Href => (tab ? `/observabilidade/${tab}` : '/observabilidade') as Href
/** Um grupo de erro aberto, no período em que ele foi visto. */
export const errorRoute = (fingerprint: string, days: number): Href => `/observabilidade/erro/${encodeURIComponent(fingerprint)}?dias=${days}` as Href
/** Uma rota, consulta ou tela aberta na aba Desempenho, no período em que foi vista. */
export const apmItemRoute = (view: string, item: string, range: string): Href => `/admin/desempenho/${view}?item=${encodeURIComponent(item)}&periodo=${range}` as Href

/** O código de uma versão de plugin guardada na Salinha. */
export const pluginCodeRoute = (id: string, version: number): Href => `/time/codigo/${encodeURIComponent(id)}?versao=${version}` as Href
