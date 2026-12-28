// Avisos enviados pelo time tech (ADR 0093): qual mostrar, para onde o botão
// leva e o rascunho de quem escreve. Puro.

import { appPathFromUrl } from '../../links/lib/appRouteLink'
import { CHANGELOG_PATH, HUB_PATH, PROPOSALS_PATH, RANKING_PATH } from '../../improvements/lib/hub'
import { SERVER_RANKING_PATH } from '../../ranking/lib/serverRanking'
import type { Aviso, AvisoInput } from '../api/avisos'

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

export type AvisoTarget =
  | { type: 'todos' }
  | { type: 'usuario'; id: string; label: string }
  | { type: 'servidor'; id: string; label: string }

export interface AvisoDraft {
  title: string
  text: string
  /** "" (sem botão), "link" ou o `target` de uma tela. */
  destination: string
  link: string
  buttonLabel: string
  days: number
  target: AvisoTarget
}

export const LINK_DESTINATION = 'link'

export const EMPTY_TARGET: AvisoTarget = { type: 'todos' }

export const EMPTY_DRAFT: AvisoDraft = {
  title: '',
  text: '',
  destination: '',
  link: '',
  buttonLabel: '',
  days: 7,
  target: EMPTY_TARGET
}

export function destinationTarget(d: AvisoDraft): string {
  return d.destination === LINK_DESTINATION ? d.link.trim() : d.destination
}

function buttonProblem(d: AvisoDraft): string | null {
  if (!d.destination) return null
  if (!d.buttonLabel.trim()) return 'Escreva o texto do botão.'
  return resolveTarget(destinationTarget(d)) ? null : 'O link precisa começar com https://.'
}

function targetProblem(target: AvisoTarget): string | null {
  if (target.type === 'usuario' && !target.id) return 'Escolha um usuário.'
  if (target.type === 'servidor' && !target.id) return 'Escolha um servidor.'
  return null
}

/** Por que ainda não dá para enviar; null = pode. */
export function draftProblem(d: AvisoDraft): string | null {
  if (!d.title.trim()) return 'Escreva o título.'
  if (!d.text.trim()) return 'Escreva o texto.'
  return buttonProblem(d) ?? targetProblem(d.target)
}

/** Monta o payload aceito por POST /api/avisos a partir do rascunho. */
export function avisoInputFromDraft(d: AvisoDraft): AvisoInput {
  const button_target = destinationTarget(d)
  return {
    title: d.title,
    text: d.text,
    days: d.days,
    button_target,
    button_label: button_target ? d.buttonLabel : '',
    target_type: d.target.type,
    target_id: d.target.type === 'todos' ? '' : d.target.id
  }
}

/** Selo discreto no topo do cartão do aviso (null para avisos globais). */
export function avisoBadgeLabel(a: Pick<Aviso, 'target_type' | 'target_label'>): string | null {
  if (a.target_type === 'usuario') return 'Aviso da equipe'
  if (a.target_type === 'servidor') {
    return a.target_label ? `Aviso para ${a.target_label}` : 'Aviso para o servidor'
  }
  return null
}

/** Resumo curto do destinatário no histórico do painel. */
export function avisoTargetSummary(a: Pick<Aviso, 'target_type' | 'target_label'>): string {
  if (a.target_type === 'usuario') return a.target_label || 'Usuário'
  if (a.target_type === 'servidor') return a.target_label ? `Servidor: ${a.target_label}` : 'Servidor'
  return 'Todos'
}

/** Título e texto da confirmação de envio conforme o destinatário. */
export function avisoConfirmCopy(target: AvisoTarget): { heading: string; reach: string } {
  if (target.type === 'usuario') {
    const who = target.label || 'este usuário'
    return {
      heading: `Enviar aviso para ${who}?`,
      reach: `aparece agora para ${who} (ou ao abrir o app). Não dá para editar depois de enviado.`
    }
  }
  if (target.type === 'servidor') {
    const server = target.label || 'este servidor'
    return {
      heading: `Enviar aviso para ${server}?`,
      reach: `aparece agora para quem está online em ${server} e, para o resto do servidor, ao abrir o app. Não dá para editar depois de enviado.`
    }
  }
  return {
    heading: 'Enviar para todo mundo?',
    reach: 'aparece agora para quem está online e, para o resto, ao abrir o app. Não dá para editar depois de enviado.'
  }
}

export type AvisoStatus = 'live' | 'expired' | 'ended'

export function avisoStatus(a: Aviso, now: Date): AvisoStatus {
  if (a.ended_at) return 'ended'
  return isLive(a, now) ? 'live' : 'expired'
}
