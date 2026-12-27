import { MAX_STATUS_TEXT, charCount } from './profileValidation'

export type NoteScope =
  | { kind: 'global' }
  | { kind: 'server'; serverId: string; hasOverride: boolean }

export interface NoteScopeCard {
  openServerId: string | null
  profile?: { status_text?: string | null }
  showingGlobal: boolean
}

export interface NoteEditorState {
  title: string
  trimmed: string
  count: number
  overLimit: boolean
  error?: string
  changed: boolean
  canSave: boolean
  canClear: boolean
  canResetToGlobal: boolean
}

/** Escopo da nota exibida no cartão: servidor (quando ativo) ou global. */
export function noteScopeFromCard(memberProfile: NoteScopeCard): NoteScope {
  if (memberProfile.openServerId && memberProfile.profile && !memberProfile.showingGlobal) {
    const statusText = memberProfile.profile.status_text
    return {
      kind: 'server',
      serverId: memberProfile.openServerId,
      hasOverride: statusText !== undefined && statusText !== null
    }
  }
  return { kind: 'global' }
}

/** Chave para fechar o editor se a pessoa alternar entre servidor e global. */
export function noteScopeKey(scope: NoteScope): string {
  if (scope.kind === 'global') return 'global'
  return `server:${scope.serverId}:${scope.hasOverride ? '1' : '0'}`
}

/** Mantém a nota em uma linha, igual ao campo das Configurações. */
export function sanitizeNoteInput(value: string): string {
  return value.replace(/\r?\n/g, ' ')
}

/** Ação de teclado no editor inline da nota. */
export function noteKeyAction(
  key: string,
  shiftKey: boolean,
  canSave: boolean,
  busy: boolean
): 'close' | 'save' | null {
  if (key === 'Escape') return busy ? null : 'close'
  if (key === 'Enter' && !shiftKey && canSave && !busy) return 'save'
  return null
}

/** Se já havia nota salva, limpar grava vazio; senão só limpa o rascunho. */
export function clearNoteAction(initialNote: string): 'save-empty' | 'clear-draft' {
  return initialNote.trim() ? 'save-empty' : 'clear-draft'
}

/** Estado derivado do editor inline da nota. */
export function noteEditorState(
  draft: string,
  initial: string,
  scope: NoteScope
): NoteEditorState {
  const trimmed = draft.trim()
  const initialTrimmed = initial.trim()
  const count = charCount(trimmed)
  const overLimit = count > MAX_STATUS_TEXT
  const changed = trimmed !== initialTrimmed
  return {
    title: scope.kind === 'server' ? 'Nota neste servidor' : 'Nota',
    trimmed,
    count,
    overLimit,
    error: overLimit ? `Até ${MAX_STATUS_TEXT} caracteres.` : undefined,
    changed,
    canSave: !overLimit && changed,
    canClear: trimmed.length > 0 || initialTrimmed.length > 0,
    canResetToGlobal: scope.kind === 'server' && scope.hasOverride
  }
}
