// Avisos enviados pelo time tech (ADR 0093): qual mostrar e para onde o botão
// leva. Puro; espelha o desktop.

import { SERVER_RANKING_ROUTE } from '../../ranking/lib/serverRanking'
import type { Aviso } from '../api/avisos'

/** O id gravado como visto no aparelho, junto dos anúncios do app (ADR 0092). */
export const avisoSeenId = (id: string): string => `aviso:${id}`

/** O mais antigo ainda no ar que este aparelho não viu, ou null. */
export function nextAviso(list: readonly Aviso[], seen: readonly string[], now: Date): Aviso | null {
  return list.find((a) => new Date(a.expires_at) > now && !seen.includes(avisoSeenId(a.id))) ?? null
}

export type AvisoAction = { kind: 'route'; path: string } | { kind: 'apoio' } | { kind: 'url'; url: string }

// O celular não tem o quadro de Propostas: o cartão fica só com o Entendi.
const SCREENS = new Map<string, AvisoAction>([
  ['app:novidades', { kind: 'route', path: '/novidades' }],
  ['app:ranking', { kind: 'route', path: '/ranking' }],
  ['app:servidores', { kind: 'route', path: SERVER_RANKING_ROUTE }],
  ['app:melhorias', { kind: 'route', path: '/melhorias' }],
  ['app:apoio', { kind: 'apoio' }]
])

/** O que o botão faz; null = sem botão (inclusive tela que o celular não tem). */
export function resolveTarget(target: string): AvisoAction | null {
  return SCREENS.get(target) ?? (/^https:\/\/[^/]/i.test(target) ? { kind: 'url', url: target } : null)
}
