import { useId, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import CloseButton from '../../../../shared/ui/CloseButton'
import { TrashIcon, UndoIcon } from '../../../../shared/ui/icons'
import NoteMusicRow from '../../../noteMusic/components/NoteMusicRow'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import { useThemeStore } from '../../../settings/store/themeStore'
import { MAX_STATUS_TEXT } from '../../lib/profileValidation'
import {
  clearNoteAction,
  noteEditorState,
  noteKeyAction,
  sanitizeNoteInput,
  type NoteScope
} from '../../lib/noteEditor'

/** O que dá para fazer com a música da nota (o texto digitado vai junto). */
export interface CardNoteMusicProps {
  onPick: (draft: string) => void
  onRemove: () => Promise<void>
}

export interface CardNoteEditorProps {
  initialNote: string
  music?: NoteMusic | null
  /** Ausente = o editor não mexe na música. */
  musicActions?: CardNoteMusicProps
  scope: NoteScope
  onSave: (text: string) => Promise<boolean>
  onResetToGlobal?: () => Promise<boolean>
  onClose: () => void
}

function NoteEditorHeader({
  fieldId,
  title,
  count,
  overLimit,
  busy,
  onClose
}: {
  fieldId: string
  title: string
  count: number
  overLimit: boolean
  busy: boolean
  onClose: () => void
}): React.JSX.Element {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <label htmlFor={fieldId} className="truncate text-ds-xs font-semibold text-strong">
        {title}
      </label>
      <div className="flex shrink-0 items-center gap-1">
        <span
          className={`text-ds-xs tabular-nums ${overLimit ? 'font-medium text-danger' : 'text-muted'}`}
        >
          {count}/{MAX_STATUS_TEXT}
        </span>
        <CloseButton size="xs" label="Cancelar" disabled={busy} onClick={onClose} />
      </div>
    </div>
  )
}

function NoteEditorActions({
  canClear,
  canSave,
  canResetToGlobal,
  busy,
  onClear,
  onSave,
  onReset
}: {
  canClear: boolean
  canSave: boolean
  canResetToGlobal: boolean
  busy: boolean
  onClear: () => void
  onSave: () => void
  onReset?: () => void
}): React.JSX.Element {
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
        {canClear && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            icon={TrashIcon}
            disabled={busy}
            onClick={onClear}
          >
            Limpar
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="primary"
          loading={busy}
          disabled={!canSave}
          onClick={onSave}
        >
          Salvar
        </Button>
      </div>
      {canResetToGlobal && onReset && (
        <div className="mt-1.5 border-t border-subtle pt-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            icon={UndoIcon}
            disabled={busy}
            className="w-full"
            onClick={onReset}
          >
            Usar nota global
          </Button>
        </div>
      )}
    </>
  )
}

/** Editor inline/popover da nota, ancorado ao balão do cartão de perfil. */
export default function CardNoteEditor({
  initialNote,
  music,
  musicActions,
  scope,
  onSave,
  onResetToGlobal,
  onClose
}: CardNoteEditorProps): React.JSX.Element {
  const appTheme = useThemeStore((s) => s.theme)
  const fieldId = useId()
  const errorId = useId()
  const [draft, setDraft] = useState(initialNote)
  const [busy, setBusy] = useState(false)
  const state = noteEditorState(draft, initialNote, scope)

  const submit = async (value: string): Promise<void> => {
    setBusy(true)
    const ok = await onSave(value)
    setBusy(false)
    if (ok) onClose()
  }

  const handleClear = (): void => {
    if (clearNoteAction(initialNote) === 'clear-draft') setDraft('')
    else void submit('')
  }

  const handleReset = async (): Promise<void> => {
    if (!onResetToGlobal) return
    setBusy(true)
    const ok = await onResetToGlobal()
    setBusy(false)
    if (ok) onClose()
  }

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    if (!busy) onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    const action = noteKeyAction(e.key, e.shiftKey, state.canSave, busy)
    if (!action) return
    e.preventDefault()
    e.stopPropagation()
    if (action === 'close') onClose()
    else void submit(state.trimmed)
  }

  return (
    <div
      data-theme={appTheme}
      role="region"
      aria-label={state.title}
      onKeyDown={handleContainerKeyDown}
      className="pt-ink-keep absolute -left-[76px] top-full z-20 mt-1.5 w-[236px] max-w-[calc(100vw-2rem)] rounded-lg border border-subtle bg-floating p-2.5 shadow-xl"
    >
      <NoteEditorHeader
        fieldId={fieldId}
        title={state.title}
        count={state.count}
        overLimit={state.overLimit}
        busy={busy}
        onClose={onClose}
      />

      <textarea
        id={fieldId}
        name="status_text"
        autoComplete="off"
        autoFocus
        rows={2}
        disabled={busy}
        value={draft}
        aria-invalid={state.overLimit || undefined}
        aria-describedby={state.error ? errorId : undefined}
        placeholder="No que você está pensando?"
        onChange={(e) => setDraft(sanitizeNoteInput(e.target.value))}
        onKeyDown={handleKeyDown}
        className="focus-ring block w-full resize-none rounded border border-subtle bg-input px-2 py-1.5 text-ds-xs leading-snug text-normal placeholder:text-muted disabled:opacity-60"
      />

      {state.error && (
        <p id={errorId} role="alert" className="mt-1 text-ds-xs text-danger">
          {state.error}
        </p>
      )}

      {musicActions && (
        <div className="mt-2">
          <NoteMusicRow
            music={music}
            disabled={busy}
            onPick={() => musicActions.onPick(draft)}
            onRemove={musicActions.onRemove}
          />
        </div>
      )}

      <NoteEditorActions
        canClear={state.canClear}
        canSave={state.canSave}
        canResetToGlobal={state.canResetToGlobal}
        busy={busy}
        onClear={handleClear}
        onSave={() => void submit(state.trimmed)}
        onReset={onResetToGlobal ? () => void handleReset() : undefined}
      />
    </div>
  )
}
