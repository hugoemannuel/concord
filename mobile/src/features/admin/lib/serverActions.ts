// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/serverActions.ts): mantenha os dois iguais.
import type {
  ActionResult,
  CleanServerBody,
  DeleteServerBody,
  RenameServerBody,
  RevokeServerInvitesBody,
  ServerCleanItem,
  ServerDetail,
  ServerMember,
  ServerProfileSummary,
  ServerRow,
  SuspendServerBody,
  TransferServerOwnerBody
} from '../api/admin'
import { dateLabel } from './format'
import { actionErrorMessage, MAX_REASON } from './userActions'
import { shortPreview, validateReason, type EditOutcome, type EditToast } from './userModeration'

// Moderação de servidores pelo painel do time (Entrega 2).
// As travas de verdade ficam no servidor; aqui escondemos ações bloqueadas
// (servidor oficial) e validamos o básico antes de enviar.

export type ServerActionKind =
  | 'suspender'
  | 'reativar'
  | 'renomear'
  | 'limpar'
  | 'transferir-posse'
  | 'revogar-convites'
  | 'apagar'

export const MAX_SERVER_NAME = 100

export const SERVER_ACTION_LABELS: Record<ServerActionKind, string> = {
  suspender: 'Suspender servidor',
  reativar: 'Reativar servidor',
  renomear: 'Renomear',
  limpar: 'Limpar perfil',
  'transferir-posse': 'Transferir posse',
  'revogar-convites': 'Revogar convites',
  apagar: 'Apagar servidor'
}

export const SERVER_ACTION_DONE: Record<ServerActionKind, string> = {
  suspender: 'Servidor suspenso.',
  reativar: 'Servidor reativado.',
  renomear: 'Nome do servidor atualizado.',
  limpar: 'Itens do servidor limpos.',
  'transferir-posse': 'Posse transferida.',
  'revogar-convites': 'Convites revogados.',
  apagar: 'Servidor apagado.'
}

export const SERVER_CLEAN_ITEMS: readonly ServerCleanItem[] = [
  'icone',
  'descricao',
  'banner',
  'faixa',
  'tag'
]

export const SERVER_CLEAN_LABELS: Record<ServerCleanItem, string> = {
  icone: 'Ícone',
  descricao: 'Descrição',
  banner: 'Banner',
  faixa: 'Faixa',
  tag: 'Tag'
}

const FLAG_FIELDS: Partial<Record<ServerCleanItem, 'has_icon' | 'has_banner' | 'has_strip'>> = {
  icone: 'has_icon',
  banner: 'has_banner',
  faixa: 'has_strip'
}

const TEXT_FIELDS: Partial<Record<ServerCleanItem, 'description' | 'tag_name'>> = {
  descricao: 'description',
  tag: 'tag_name'
}

export interface ServerCleanOption {
  item: ServerCleanItem
  label: string
  /** Prévia curta de texto (descrição, tag); null quando imagem ou vazio. */
  preview: string | null
  /** true só quando `server.profile` chegou e o item já está vazio. */
  empty: boolean
}

export interface ServerProfileTextEntry {
  label: string
  value: string
}

/** Ações visíveis no detalhe do servidor (o servidor oficial bloqueia suspender, transferir e apagar). */
export function visibleServerActions(server: ServerDetail): ServerActionKind[] {
  if (server.official) return ['renomear', 'limpar', 'revogar-convites']
  return [
    server.suspended_at ? 'reativar' : 'suspender',
    'renomear',
    'limpar',
    'transferir-posse',
    'revogar-convites',
    'apagar'
  ]
}

/** Membros humanos que podem receber a posse do servidor (exclui o dono atual e bots). */
export function transferCandidates(server: ServerDetail): ServerMember[] {
  return (server.members_list ?? []).filter((m) => m.id !== server.owner.id && !m.is_bot)
}

/** Selos do servidor na lista e no detalhe. */
export function serverMarkers(row: Pick<ServerRow, 'official' | 'suspended_at'>): string[] {
  const markers: [boolean, string][] = [
    [Boolean(row.official), 'Oficial'],
    [Boolean(row.suspended_at), 'Suspenso']
  ]
  return markers.filter(([on]) => on).map(([, label]) => label)
}

/** Situação textual do servidor para o detalhe. */
export function serverSituation(
  server: Pick<ServerRow, 'suspended_at'>,
  timeZone?: string
): string {
  return server.suspended_at ? `Suspenso em ${dateLabel(server.suspended_at, timeZone)}` : 'Ativo'
}

function cleanOptionFor(item: ServerCleanItem, profile?: ServerProfileSummary): ServerCleanOption {
  const label = SERVER_CLEAN_LABELS[item]
  if (!profile) return { item, label, preview: null, empty: false }
  const flagKey = FLAG_FIELDS[item]
  if (flagKey) return { item, label, preview: null, empty: !profile[flagKey] }
  const textKey = TEXT_FIELDS[item]
  const preview = textKey ? shortPreview(profile[textKey] ?? '') : null
  return { item, label, preview, empty: preview === null }
}

/** Opções do modal de limpar itens do servidor, com prévia curta e indicação de vazio. */
export function serverCleanOptions(profile?: ServerProfileSummary): ServerCleanOption[] {
  return SERVER_CLEAN_ITEMS.map((item) => cleanOptionFor(item, profile))
}

/** true quando sabemos pelo `profile` que todos os itens do servidor já estão limpos. */
export function allServerProfileEmpty(profile?: ServerProfileSummary): boolean {
  return profile !== undefined && serverCleanOptions(profile).every((o) => o.empty)
}

/** Alterna um item selecionado mantendo a ordem canônica. */
export function toggleServerCleanItem(
  selected: ServerCleanItem[],
  item: ServerCleanItem
): ServerCleanItem[] {
  const next = new Set(selected)
  if (next.has(item)) next.delete(item)
  else next.add(item)
  return SERVER_CLEAN_ITEMS.filter((k) => next.has(k))
}

const SERVER_TEXT_ITEMS: readonly ('descricao' | 'tag')[] = ['descricao', 'tag']

/** Campos de texto preenchidos do perfil do servidor para exibir no detalhe. */
export function serverProfileTextEntries(
  profile?: ServerProfileSummary
): ServerProfileTextEntry[] {
  if (!profile) return []
  const entries: ServerProfileTextEntry[] = []
  for (const item of SERVER_TEXT_ITEMS) {
    const key = TEXT_FIELDS[item]!
    const value = (profile[key] ?? '').trim()
    if (value) entries.push({ label: SERVER_CLEAN_LABELS[item], value })
  }
  return entries
}

export function validateSuspendReason(raw: string): string | null {
  const value = raw.trim()
  if (!value) return 'Informe o motivo da suspensão.'
  if (value.length > MAX_REASON) {
    return `O motivo pode ter no máximo ${MAX_REASON} caracteres.`
  }
  return null
}

export function validateServerName(raw: string): string | null {
  const value = raw.trim()
  if (!value) return 'Informe o novo nome do servidor.'
  if (value.length > MAX_SERVER_NAME) {
    return `O nome do servidor pode ter no máximo ${MAX_SERVER_NAME} caracteres.`
  }
  return null
}

export function validateDeleteConfirmation(raw: string, serverName: string): string | null {
  if (raw.trim() !== serverName.trim()) {
    return 'Digite o nome exato do servidor para confirmar.'
  }
  return null
}

export function validateServerCleanItems(items: ServerCleanItem[]): string | null {
  return items.length === 0 ? 'Selecione pelo menos um item para limpar.' : null
}

export function validateTransferOwner(newOwnerId: string): string | null {
  return newOwnerId.trim() ? null : 'Escolha o membro que receberá a posse.'
}

export function validateRenameForm(name: string, reason: string): string | null {
  return validateServerName(name) ?? validateReason(reason)
}

export function validateCleanServerForm(items: ServerCleanItem[], reason: string): string | null {
  return validateServerCleanItems(items) ?? validateReason(reason)
}

export function validateTransferForm(newOwnerId: string, reason: string): string | null {
  return validateTransferOwner(newOwnerId) ?? validateReason(reason)
}

export function validateDeleteServerForm(
  confirmation: string,
  serverName: string,
  reason: string
): string | null {
  return validateDeleteConfirmation(confirmation, serverName) ?? validateReason(reason)
}

export function validateRevokeInvitesForm(reason: string): string | null {
  return validateReason(reason)
}

function optionalReason(raw: string): { motivo?: string } {
  const motivo = raw.trim().slice(0, MAX_REASON)
  return motivo ? { motivo } : {}
}

export function suspendServerPayload(reason: string): SuspendServerBody {
  return { motivo: reason.trim().slice(0, MAX_REASON) }
}

export function deleteServerPayload(confirmation: string, reason = ''): DeleteServerBody {
  return { confirmacao: confirmation.trim(), ...optionalReason(reason) }
}

export function renameServerPayload(name: string, reason = ''): RenameServerBody {
  return { nome: name.trim(), ...optionalReason(reason) }
}

export function cleanServerPayload(itens: ServerCleanItem[], reason = ''): CleanServerBody {
  return { itens, ...optionalReason(reason) }
}

export function transferOwnerPayload(newOwnerId: string, reason = ''): TransferServerOwnerBody {
  return { novo_dono_id: newOwnerId.trim(), ...optionalReason(reason) }
}

export function revokeInvitesPayload(reason = ''): RevokeServerInvitesBody {
  return optionalReason(reason)
}

export function cleanServerRowPatch(items: ServerCleanItem[]): Partial<ServerRow> {
  return items.includes('icone') ? { icon_url: '' } : {}
}

export function transferOwnerRowPatch(candidate: ServerMember | undefined): Partial<ServerRow> {
  if (!candidate) return {}
  return {
    owner: {
      id: candidate.id,
      username: candidate.username,
      display_name: candidate.display_name,
      avatar_url: candidate.avatar_url
    }
  }
}

/** Aplica um patch otimista na linha da busca de servidores. */
export function serverRowAfterPatch(row: ServerRow, changes: Partial<ServerRow>): ServerRow {
  return Object.keys(changes).length === 0 ? row : { ...row, ...changes }
}

/** Toast depois da ação: o efeito, ou que o servidor já estava assim. */
export function serverActionDoneMessage(kind: ServerActionKind, changed: boolean): string {
  return changed ? SERVER_ACTION_DONE[kind] : 'Nada mudou: o servidor já estava assim.'
}

/** Executa a ação, mostra toast e devolve o resultado para o modal fechar ou mostrar erro. */
export async function performServerAction(
  kind: ServerActionKind,
  send: () => Promise<ActionResult>,
  toast: EditToast
): Promise<EditOutcome> {
  try {
    const { changed } = await send()
    toast[changed ? 'success' : 'info'](serverActionDoneMessage(kind, changed))
    return { ok: true, changed, error: null }
  } catch (err) {
    const error = actionErrorMessage(err)
    toast.error(error)
    return { ok: false, changed: false, error }
  }
}
