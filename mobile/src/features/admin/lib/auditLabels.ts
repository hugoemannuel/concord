// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/auditLabels.ts): mantenha os dois iguais.
import type { AuditEntry, Person } from '../api/admin'

// Rótulos da aba Auditoria. Ação ou tipo de alvo que o app ainda não conhece
// (outra área gravou) aparece com o texto cru, sem sumir.

const ACTIONS: Record<string, string> = {
  'usuario.confirmar_email': 'confirmou o e-mail',
  'usuario.encerrar_sessoes': 'encerrou as sessões',
  'usuario.resetar_senha': 'resetou a senha',
  'usuario.limpar_digitando': 'limpou a frase do digitando',
  'usuario.suspender': 'suspendeu',
  'usuario.reativar': 'reativou',
  'usuario.fundador_dar': 'deu o Fundador',
  'usuario.fundador_tirar': 'tirou o Fundador',
  'denuncia.aviso': 'avisou (denúncia)',
  'denuncia.limpeza': 'limpou o perfil (denúncia)',
  'denuncia.suspensao': 'suspendeu (denúncia)',
  'denuncia.banimento': 'baniu (denúncia)',
  'denuncia.reativacao': 'reativou (denúncia)',
  'denuncia.reabertura': 'reabriu a denúncia',
  'comunicado.testar': 'mandou um comunicado só para si',
  'comunicado.enviar': 'mandou um comunicado',
  'xp_event.agendar': 'agendou um evento de XP',
  'xp_event.alterar': 'alterou um evento de XP',
  'xp_event.cancelar': 'cancelou um evento de XP'
}

const TARGET_TYPES: Record<string, string> = {
  usuario: 'Conta',
  servidor: 'Servidor',
  comunicado: 'Comunicado',
  evento_xp: 'Evento de XP'
}

export function actionLabel(action: string): string {
  return ACTIONS[action] ?? action
}

/** No seletor de ações: "Suspendeu" (a crua fica como veio). */
export function actionOptionLabel(action: string): string {
  const label = ACTIONS[action]
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : action
}

export function targetTypeLabel(type: string): string {
  return TARGET_TYPES[type] ?? type
}

/** Nome de quem aparece numa lista: o nome, o @ ou "Conta apagada". */
export function actorLabel(person: Person | null): string {
  if (!person) return 'Conta apagada'
  return person.display_name || `@${person.username}`
}

/** O alvo: o rótulo que o servidor manda ("@conta" ou o nome do servidor) ou, se sumiu, o id. */
export function auditTarget(entry: AuditEntry): string {
  return entry.target_label || entry.target_id
}

/** O que vale mostrar do detalhe: o motivo e se o alvo era do time. */
export function auditDetailParts(detail: unknown): string[] {
  if (!detail || typeof detail !== 'object') return []
  const { motivo, alvo_do_time: teamTarget } = detail as Record<string, unknown>
  const parts: string[] = []
  if (typeof motivo === 'string' && motivo.trim()) parts.push(`Motivo: ${motivo.trim()}`)
  if (teamTarget === true) parts.push('alvo do time')
  return parts
}
