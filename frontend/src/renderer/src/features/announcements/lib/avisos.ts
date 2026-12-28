// Avisos enviados pelo time tech (ADR 0093): qual mostrar, para onde o botão
// leva e o rascunho de quem escreve. Puro.

import { appPathFromUrl } from '../../links/lib/appRouteLink'
import { CHANGELOG_PATH, HUB_PATH, PROPOSALS_PATH, RANKING_PATH } from '../../improvements/lib/hub'
import { SERVER_RANKING_PATH } from '../../ranking/lib/serverRanking'
import type { Aviso } from '../api/avisos'

/** Limites do servidor (internal/aviso/model.go). */
export const MAX_TITLE = 80
export const MAX_TEXT = 600
export const MAX_BUTTON = 30

export const DAYS_OPTIONS = [1, 3, 7, 14, 30] as const

/** O id gravado como visto no aparelho, junto dos anúncios do app (ADR 0092). */
export const avisoSeenId = (id: string): string => `aviso:${id}`

const isLive = (a: Aviso, now: Date): boolean => new Date(a.expires_at) > now

/** O mais antigo ainda no ar que este aparelho não viu, ou null. */
export function nextAviso(list: readonly Aviso[], seen: readonly string[], now: Date): Aviso | null {
  return list.find((a) => isLive(a, now) && !seen.includes(avisoSeenId(a.id))) ?? null
}

export type AvisoAction = { kind: 'route'; path: string } | { kind: 'apoio' } | { kind: 'url'; url: string }

interface Screen {
  target: string
  label: string
  action: AvisoAction
}

/** Telas que o botão pode abrir; as mesmas do servidor. */
export const SCREENS: readonly Screen[] = [
  { target: 'app:novidades', label: 'Novidades', action: { kind: 'route', path: CHANGELOG_PATH } },
  { target: 'app:propostas', label: 'Propostas de melhorias', action: { kind: 'route', path: PROPOSALS_PATH } },
  { target: 'app:ranking', label: 'Rank global de pessoas', action: { kind: 'route', path: RANKING_PATH } },
  { target: 'app:servidores', label: 'Rank global de servidores', action: { kind: 'route', path: SERVER_RANKING_PATH } },
  { target: 'app:melhorias', label: 'Melhorias', action: { kind: 'route', path: HUB_PATH } },
  { target: 'app:apoio', label: 'Campanha de apoio', action: { kind: 'apoio' } }
]

function isHttpsUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && url.hostname !== ''
  } catch {
    return false
  }
}

/** O que o botão faz; null = sem botão (inclusive tela que esta versão do app não conhece). */
/** `origins`: os endereços deste servidor; o link de uma tela nossa abre no app, não no navegador. */
export function resolveTarget(target: string, origins: readonly (string | undefined)[] = []): AvisoAction | null {
  const screen = SCREENS.find((s) => s.target === target)
  if (screen) return screen.action
  if (!isHttpsUrl(target)) return null
  const path = appPathFromUrl(target, origins)
  return path ? { kind: 'route', path } : { kind: 'url', url: target }
}

export interface AvisoDraft {
  title: string
  text: string
  /** "" (sem botão), "link" ou o `target` de uma tela. */
  destination: string
  link: string
  buttonLabel: string
  days: number
}

export const LINK_DESTINATION = 'link'

export const EMPTY_DRAFT: AvisoDraft = { title: '', text: '', destination: '', link: '', buttonLabel: '', days: 7 }

export function destinationTarget(d: AvisoDraft): string {
  return d.destination === LINK_DESTINATION ? d.link.trim() : d.destination
}

function buttonProblem(d: AvisoDraft): string | null {
  if (!d.destination) return null
  if (!d.buttonLabel.trim()) return 'Escreva o texto do botão.'
  return resolveTarget(destinationTarget(d)) ? null : 'O link precisa começar com https://.'
}

/** Por que ainda não dá para enviar; null = pode. */
export function draftProblem(d: AvisoDraft): string | null {
  if (!d.title.trim()) return 'Escreva o título.'
  if (!d.text.trim()) return 'Escreva o texto.'
  return buttonProblem(d)
}

export type AvisoStatus = 'live' | 'expired' | 'ended'

export function avisoStatus(a: Aviso, now: Date): AvisoStatus {
  if (a.ended_at) return 'ended'
  return isLive(a, now) ? 'live' : 'expired'
}
