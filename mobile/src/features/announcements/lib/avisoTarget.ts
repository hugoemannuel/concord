// Para quem vai o aviso do time (ADR 0093): todos, uma conta ou um servidor. Puro.
// Porte do desktop (frontend/src/renderer/src/features/announcements/lib/avisos.ts).
import type { Aviso, AvisoTargetType } from '../api/avisos'

/** `id` vazio: o tipo foi escolhido, mas ainda falta dizer quem. */
export type AvisoTarget = { type: 'todos' } | { type: 'usuario' | 'servidor'; id: string; label: string }

export const EMPTY_TARGET: AvisoTarget = { type: 'todos' }

/** O destinatário por escolher de cada tipo. */
export function emptyTargetFor(type: AvisoTargetType): AvisoTarget {
  return type === 'todos' ? EMPTY_TARGET : { type, id: '', label: '' }
}

/** O que falta escolher; null = nada. */
export function targetProblem(target: AvisoTarget): string | null {
  if (target.type === 'todos' || target.id) return null
  return target.type === 'usuario' ? 'Escolha um usuário.' : 'Escolha um servidor.'
}

type Addressed = Pick<Aviso, 'target_type' | 'target_label'>

/** Selo discreto no topo do cartão do aviso (null para avisos globais). */
export function avisoBadgeLabel(a: Addressed): string | null {
  if (a.target_type === 'usuario') return 'Aviso da equipe'
  if (a.target_type === 'servidor') return a.target_label ? `Aviso para ${a.target_label}` : 'Aviso para o servidor'
  return null
}

/** Resumo curto do destinatário no histórico do painel. */
export function avisoTargetSummary(a: Addressed): string {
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
