// O rascunho de quem escreve um aviso (ADR 0093). Puro.
// Porte do desktop (frontend/src/renderer/src/features/announcements/lib/avisos.ts).
import type { Aviso } from '../api/avisos'
import type { AvisoInput } from '../api/avisosAdmin'
import { EMPTY_TARGET, targetProblem, type AvisoTarget } from './avisoTarget'

/** Limites do servidor (internal/aviso/model.go). */
export const MAX_TITLE = 80
export const MAX_TEXT = 600
export const MAX_BUTTON = 30
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const DAYS_OPTIONS = [1, 3, 7, 14, 30] as const

export const LINK_DESTINATION = 'link'

/** Para onde o botão pode levar; as telas são as mesmas do servidor. */
export const DESTINATIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Sem botão' },
  { value: 'app:novidades', label: 'Novidades' },
  { value: 'app:propostas', label: 'Propostas de melhorias' },
  { value: 'app:ranking', label: 'Rank global de pessoas' },
  { value: 'app:servidores', label: 'Rank global de servidores' },
  { value: 'app:melhorias', label: 'Melhorias' },
  { value: 'app:apoio', label: 'Campanha de apoio' },
  { value: LINK_DESTINATION, label: 'Um link' }
]

export interface AvisoDraft {
  title: string
  text: string
  /** "" (sem botão), "link" ou uma tela de DESTINATIONS. */
  destination: string
  link: string
  buttonLabel: string
  days: number
  target: AvisoTarget
}

export const EMPTY_DRAFT: AvisoDraft = { title: '', text: '', destination: '', link: '', buttonLabel: '', days: 7, target: EMPTY_TARGET }

const isHttpsUrl = (raw: string): boolean => /^https:\/\/[^\s/?#]+/i.test(raw)

function buttonProblem(d: AvisoDraft): string | null {
  if (!d.destination) return null
  if (!d.buttonLabel.trim()) return 'Escreva o texto do botão.'
  if (d.destination !== LINK_DESTINATION) return null
  return isHttpsUrl(d.link.trim()) ? null : 'O link precisa começar com https://.'
}

/** Por que ainda não dá para enviar; null = pode. */
export function draftProblem(d: AvisoDraft): string | null {
  if (!d.title.trim()) return 'Escreva o título.'
  if (!d.text.trim()) return 'Escreva o texto.'
  return buttonProblem(d) ?? targetProblem(d.target)
}

/** O pedido: sem destino, o texto do botão não vai. */
export function avisoInput(d: AvisoDraft): AvisoInput {
  const target = d.destination === LINK_DESTINATION ? d.link.trim() : d.destination
  return {
    title: d.title,
    text: d.text,
    days: d.days,
    button_target: target,
    button_label: target && d.buttonLabel,
    target_type: d.target.type,
    target_id: d.target.type === 'todos' ? '' : d.target.id
  }
}

export type AvisoStatus = 'live' | 'expired' | 'ended'

export function avisoStatus(a: Aviso, now: number): AvisoStatus {
  if (a.ended_at) return 'ended'
  return Date.parse(a.expires_at) > now ? 'live' : 'expired'
}
