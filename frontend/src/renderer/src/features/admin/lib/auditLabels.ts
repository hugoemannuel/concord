import type { AuditEntry, Person, ProfileCleanItem, ServerCleanItem } from '../api/admin'
import { SERVER_CLEAN_LABELS } from './serverActions'
import { PROFILE_ITEM_LABELS } from './userModeration'

// Rótulos da aba Auditoria. Ação ou tipo de alvo que o app ainda não conhece
// (outra área gravou) aparece com o texto cru, sem sumir.

const ACTIONS: Record<string, string> = {
  'usuario.confirmar_email': 'confirmou o e-mail',
  'usuario.encerrar_sessoes': 'encerrou as sessões',
  'usuario.resetar_senha': 'resetou a senha',
  'usuario.alterar_username': 'alterou o @',
  'usuario.alterar_nome': 'alterou o nome de exibição',
  'usuario.alterar_email': 'alterou o e-mail',
  'usuario.limpar_perfil': 'limpou itens do perfil',
  'usuario.limpar_digitando': 'limpou a frase do digitando',
  'usuario.remover_castigo': 'removeu o castigo',
  'usuario.suspender': 'suspendeu',
  'usuario.reativar': 'reativou',
  'usuario.fundador_dar': 'deu o Fundador',
  'usuario.fundador_tirar': 'tirou o Fundador',
  'usuario.moderador_dar': 'tornou moderador global',
  'usuario.moderador_tirar': 'tirou o moderador global',
  'moderacao.suspensao': 'suspendeu pelo perfil',
  'moderacao.banimento': 'baniu pelo perfil',
  'moderacao.reativacao': 'reativou pelo perfil',
  'servidor.suspender': 'suspendeu o servidor',
  'servidor.reativar': 'reativou o servidor',
  'servidor.apagar': 'apagou o servidor',
  'servidor.renomear': 'renomeou o servidor',
  'servidor.limpar': 'limpou itens do servidor',
  'servidor.transferir_posse': 'transferiu a posse do servidor',
  'servidor.revogar_convites': 'revogou os convites do servidor',
  'denuncia.aviso': 'avisou (denúncia)',
  'denuncia.limpeza': 'limpou o perfil (denúncia)',
  'denuncia.suspensao': 'suspendeu (denúncia)',
  'denuncia.banimento': 'baniu (denúncia)',
  'denuncia.reativacao': 'reativou (denúncia)',
  'denuncia.reabertura': 'reabriu a denúncia',
  'comunicado.testar': 'mandou um comunicado só para si',
  'comunicado.enviar': 'mandou um comunicado',
  'aviso.enviar': 'enviou um aviso',
  'aviso.encerrar': 'encerrou um aviso',
  'xp_event.agendar': 'agendou um evento de XP',
  'xp_event.alterar': 'alterou um evento de XP',
  'xp_event.cancelar': 'cancelou um evento de XP',
  'salinhas.cancelar': 'cancelou a partida',
  'salinhas.apagar': 'apagou a partida e os avisos'
}

const TARGET_TYPES: Record<string, string> = {
  usuario: 'Conta',
  servidor: 'Servidor',
  comunicado: 'Comunicado',
  aviso: 'Aviso',
  evento_xp: 'Evento de XP',
  partida: 'Partida'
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

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function changePart(d: Record<string, unknown>): string | null {
  const before =
    nonEmptyString(d.antes) || nonEmptyString(d.antes_mascarado) || nonEmptyString(d.de)
  const after =
    nonEmptyString(d.depois) || nonEmptyString(d.depois_mascarado) || nonEmptyString(d.para)
  if (!after) return null
  return before ? `De ${before} para ${after}` : `Para ${after}`
}

function itemLabel(item: string): string {
  return (
    PROFILE_ITEM_LABELS[item as ProfileCleanItem] ??
    SERVER_CLEAN_LABELS[item as ServerCleanItem] ??
    item
  )
}

function itemsPart(d: Record<string, unknown>): string | null {
  if (!Array.isArray(d.itens)) return null
  const labels = d.itens.map(nonEmptyString).filter(Boolean).map(itemLabel)
  return labels.length > 0 ? `Itens: ${labels.join(', ')}` : null
}

/** O que vale mostrar do detalhe: mudança, nome, itens limpos, título, motivo e se o alvo era do time. */
export function auditDetailParts(detail: unknown): string[] {
  if (!detail || typeof detail !== 'object') return []
  const d = detail as Record<string, unknown>
  const parts: string[] = []
  const change = changePart(d)
  if (change) parts.push(change)
  const name = nonEmptyString(d.nome)
  if (name && !change) parts.push(`Nome: ${name}`)
  const items = itemsPart(d)
  if (items) parts.push(items)
  const title = nonEmptyString(d.titulo)
  if (title) parts.push(`Título: ${title}`)
  const reason = nonEmptyString(d.motivo)
  if (reason) parts.push(`Motivo: ${reason}`)
  if (d.alvo_do_time === true) parts.push('alvo do time')
  return parts
}
