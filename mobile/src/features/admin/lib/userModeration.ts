// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/userModeration.ts): mantenha os dois iguais.
import type {
  ActionResult,
  ChangeDisplayNameBody,
  ChangeEmailBody,
  ChangeUsernameBody,
  CleanProfileBody,
  ProfileCleanItem,
  UserDetail,
  UserProfileSummary,
  UserRow
} from '../api/admin'
import { actionErrorMessage, MAX_REASON } from './userActions'

// Moderação de dados e perfil de contas pelo painel do time (Entrega 1).
// As travas de verdade ficam no servidor; aqui só escondemos o que ele recusaria
// e validamos o básico antes de enviar.

export type UserEditKind = 'alterar-username' | 'alterar-nome' | 'alterar-email' | 'limpar-perfil'

export type IdentityEditKind = 'alterar-username' | 'alterar-nome'

export const MIN_USERNAME = 1
export const MAX_USERNAME = 32
export const MIN_DISPLAY_NAME = 1
export const MAX_DISPLAY_NAME = 32
export const PREVIEW_LIMIT = 80

export const EDIT_LABELS: Record<UserEditKind, string> = {
  'alterar-username': 'Alterar @',
  'alterar-nome': 'Alterar nome',
  'alterar-email': 'Alterar e-mail',
  'limpar-perfil': 'Limpar perfil'
}

export const EDIT_DONE: Record<UserEditKind, string> = {
  'alterar-username': 'Nome de usuário atualizado.',
  'alterar-nome': 'Nome de exibição atualizado.',
  'alterar-email': 'E-mail atualizado.',
  'limpar-perfil': 'Perfil limpo.'
}

export const PROFILE_CLEAN_ITEMS: readonly ProfileCleanItem[] = [
  'avatar',
  'banner',
  'bio',
  'nota',
  'digitando'
]

export const PROFILE_ITEM_LABELS: Record<ProfileCleanItem, string> = {
  avatar: 'Avatar',
  banner: 'Banner',
  bio: 'Bio',
  nota: 'Nota',
  digitando: 'Frase do "digitando"'
}

const FLAG_FIELDS: Partial<Record<ProfileCleanItem, 'has_avatar' | 'has_banner'>> = {
  avatar: 'has_avatar',
  banner: 'has_banner'
}

const TEXT_FIELDS: Partial<Record<ProfileCleanItem, 'bio' | 'status_text' | 'typing_phrase'>> = {
  bio: 'bio',
  nota: 'status_text',
  digitando: 'typing_phrase'
}

/** O texto do item como o time lê: a nota traz junto o nome da música. */
function itemText(item: ProfileCleanItem, profile: UserProfileSummary): string {
  const key = TEXT_FIELDS[item]
  const text = key ? (profile[key] ?? '') : ''
  if (item !== 'nota' || !profile.note_music) return text
  return [text.trim(), `Música: ${profile.note_music}`].filter(Boolean).join(' · ')
}

export interface ProfileCleanOption {
  item: ProfileCleanItem
  label: string
  /** Prévia curta de texto (bio, nota, frase); null quando imagem ou vazio. */
  preview: string | null
  /** true só quando `user.profile` chegou e o item já está vazio. */
  empty: boolean
}

export interface ProfileTextEntry {
  label: string
  value: string
}

/** Ações de edição/limpeza visíveis para a conta (bots e apagadas não têm nenhuma). */
export function visibleEditActions(d: UserDetail, myId: string | null): UserEditKind[] {
  if (d.removed || d.is_bot) return []
  const self = myId === null || d.id === myId
  const actions: UserEditKind[] = ['alterar-username', 'alterar-nome']
  if (!self && !d.team) actions.push('alterar-email')
  if (!self) actions.push('limpar-perfil')
  return actions
}

/** Prévia curta de texto de perfil (null quando só espaços). */
export function shortPreview(raw: string, max = PREVIEW_LIMIT): string | null {
  const text = raw.trim()
  if (!text) return null
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}

function optionFor(item: ProfileCleanItem, profile?: UserProfileSummary): ProfileCleanOption {
  const label = PROFILE_ITEM_LABELS[item]
  if (!profile) return { item, label, preview: null, empty: false }
  const flagKey = FLAG_FIELDS[item]
  if (flagKey) return { item, label, preview: null, empty: !profile[flagKey] }
  const preview = shortPreview(itemText(item, profile))
  return { item, label, preview, empty: preview === null }
}

/** Opções do modal de limpar perfil, com prévia curta e estado de vazio. */
export function profileCleanOptions(profile?: UserProfileSummary): ProfileCleanOption[] {
  return PROFILE_CLEAN_ITEMS.map((item) => optionFor(item, profile))
}

/** Itens do perfil que têm conteúdo preenchido (vazio quando `profile` não veio). */
export function filledProfileItems(profile?: UserProfileSummary): ProfileCleanItem[] {
  if (!profile) return []
  return profileCleanOptions(profile)
    .filter((o) => !o.empty)
    .map((o) => o.item)
}

/** true quando sabemos pelo `profile` que todos os itens já estão limpos. */
export function allProfileEmpty(profile?: UserProfileSummary): boolean {
  return profile !== undefined && filledProfileItems(profile).length === 0
}

const PROFILE_TEXT_ITEMS: readonly ('bio' | 'nota' | 'digitando')[] = ['bio', 'nota', 'digitando']

/** Campos de texto preenchidos do perfil para mostrar no detalhe da conta. */
export function profileTextEntries(profile?: UserProfileSummary): ProfileTextEntry[] {
  if (!profile) return []
  const entries: ProfileTextEntry[] = []
  for (const item of PROFILE_TEXT_ITEMS) {
    const value = itemText(item, profile).trim()
    if (value) entries.push({ label: PROFILE_ITEM_LABELS[item], value })
  }
  return entries
}

/** Alterna um item selecionado no modal de limpar perfil mantendo a ordem canônica. */
export function toggleCleanItem(
  selected: ProfileCleanItem[],
  item: ProfileCleanItem
): ProfileCleanItem[] {
  const next = new Set(selected)
  if (next.has(item)) next.delete(item)
  else next.add(item)
  return PROFILE_CLEAN_ITEMS.filter((k) => next.has(k))
}

export function validateReason(raw: string): string | null {
  return raw.trim().length > MAX_REASON
    ? `O motivo pode ter no máximo ${MAX_REASON} caracteres.`
    : null
}

export function validateUsername(raw: string): string | null {
  const value = raw.trim()
  if (value.length < MIN_USERNAME) return 'Informe o nome de usuário.'
  if (value.length > MAX_USERNAME) {
    return `O nome de usuário pode ter no máximo ${MAX_USERNAME} caracteres.`
  }
  return null
}

export function validateDisplayName(raw: string): string | null {
  const value = raw.trim()
  if (value.length < MIN_DISPLAY_NAME) return 'Informe o nome de exibição.'
  if (value.length > MAX_DISPLAY_NAME) {
    return `O nome de exibição pode ter no máximo ${MAX_DISPLAY_NAME} caracteres.`
  }
  return null
}

export function validateEmail(raw: string): string | null {
  const value = raw.trim()
  const at = value.indexOf('@')
  if (!value || at <= 0 || at === value.length - 1) return 'Informe um e-mail válido.'
  return null
}

export function validateCleanItems(items: ProfileCleanItem[]): string | null {
  return items.length === 0 ? 'Selecione pelo menos um item para limpar.' : null
}

export function validateIdentityForm(
  kind: IdentityEditKind,
  value: string,
  reason: string
): string | null {
  const fieldError =
    kind === 'alterar-username' ? validateUsername(value) : validateDisplayName(value)
  return fieldError ?? validateReason(reason)
}

export function validateEmailForm(email: string, reason: string): string | null {
  return validateEmail(email) ?? validateReason(reason)
}

export function validateCleanForm(items: ProfileCleanItem[], reason: string): string | null {
  return validateCleanItems(items) ?? validateReason(reason)
}

export function identityInitialValue(kind: IdentityEditKind, user: UserDetail): string {
  return kind === 'alterar-username' ? user.username : user.display_name
}

export function isIdentityEdit(kind: UserEditKind | null): kind is IdentityEditKind {
  return kind === 'alterar-username' || kind === 'alterar-nome'
}

export function cleanRowPatch(items: ProfileCleanItem[]): Partial<UserRow> {
  return items.includes('avatar') ? { avatar_url: '' } : {}
}

/** Encaminha o resultado da edição para erro inline ou fechamento do modal. */
export function applyEditOutcome(
  outcome: EditOutcome,
  onError: (error: string | null) => void,
  onSuccess: () => void
): void {
  onError(outcome.error)
  if (outcome.ok) onSuccess()
}

function reasonBody(raw: string): { motivo?: string } {
  const motivo = raw.trim().slice(0, MAX_REASON)
  return motivo ? { motivo } : {}
}

export function usernamePayload(username: string, reason = ''): ChangeUsernameBody {
  return { username: username.trim(), ...reasonBody(reason) }
}

export function displayNamePayload(displayName: string, reason = ''): ChangeDisplayNameBody {
  return { display_name: displayName.trim(), ...reasonBody(reason) }
}

export function emailPayload(
  email: string,
  verificado: boolean,
  encerrarSessoes: boolean,
  reason = ''
): ChangeEmailBody {
  return {
    email: email.trim(),
    verificado,
    encerrar_sessoes: encerrarSessoes,
    ...reasonBody(reason)
  }
}

export function cleanProfilePayload(itens: ProfileCleanItem[], reason = ''): CleanProfileBody {
  return { itens, ...reasonBody(reason) }
}

/** Patch otimista de verificação após troca de e-mail. */
export function emailRowPatch(
  currentEmail: string,
  nextEmail: string,
  verified: boolean
): Partial<UserRow> {
  if (verified) return { verified: true }
  return currentEmail.trim().toLowerCase() !== nextEmail.trim().toLowerCase()
    ? { verified: false }
    : {}
}

/** Aplica um patch otimista na linha da busca (devolve a mesma referência se vazio). */
export function rowAfterEdit(row: UserRow, changes: Partial<UserRow>): UserRow {
  return Object.keys(changes).length === 0 ? row : { ...row, ...changes }
}

/** Toast depois da edição: o efeito, ou que a conta já estava assim. */
export function editDoneMessage(kind: UserEditKind, changed: boolean): string {
  return changed ? EDIT_DONE[kind] : 'Nada mudou: a conta já estava assim.'
}

export interface EditToast {
  success: (msg: string) => unknown
  info: (msg: string) => unknown
  error: (msg: string) => unknown
}

export interface EditOutcome {
  ok: boolean
  changed: boolean
  error: string | null
}

/** Executa a edição, mostra toast e devolve o resultado para o modal decidir fechar ou mostrar erro. */
export async function performEdit(
  kind: UserEditKind,
  send: () => Promise<ActionResult>,
  toast: EditToast
): Promise<EditOutcome> {
  try {
    const { changed } = await send()
    toast[changed ? 'success' : 'info'](editDoneMessage(kind, changed))
    return { ok: true, changed, error: null }
  } catch (err) {
    const error = actionErrorMessage(err)
    toast.error(error)
    return { ok: false, changed: false, error }
  }
}
