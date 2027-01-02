import { useRef, useState, type Ref } from 'react'
import { PencilIcon, PlusIcon } from '../../../../shared/ui/icons'
import type { CardSpot } from '../../lib/cardSpots'
import { noteScopeKey, type NoteScope } from '../../lib/noteEditor'
import NoteMusicPlayer from '../../../noteMusic/components/NoteMusicPlayer'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import CardNoteEditor, { type CardNoteMusicProps } from './CardNoteEditor'
import EditableSpot from './EditableSpot'

export interface CardNoteQuickProps {
  scope: NoteScope
  onSave: (text: string) => Promise<boolean>
  onResetToGlobal?: () => Promise<boolean>
  /** Adicionar, trocar ou tirar a música da nota. */
  music?: CardNoteMusicProps
}

interface CardNoteProps {
  note?: string
  /** A música da nota: o botão de tocar fica embaixo do texto. */
  music?: NoteMusic | null
  onAdd?: () => void
  /** O convite do balão vazio (no editor: "No que você está pensando?"). */
  placeholder?: string
  /** Prévia do editor: a nota abre o modal dela. */
  onEdit?: (spot: CardSpot) => void
  /** Próprio cartão (fora da prévia): edita a nota inline no balão. */
  quickNote?: CardNoteQuickProps
}

const EMPTY_BUBBLE_CLASS =
  'focus-ring relative flex max-w-[170px] cursor-pointer items-center gap-1.5 rounded-xl border border-subtle bg-primary px-3 py-2 text-left text-ds-xs italic text-muted shadow-lg transition-colors hover:text-normal'

const NOTE_TEXT_CLASS =
  'relative max-w-[170px] break-words rounded-xl border border-subtle bg-primary px-3 py-2 text-ds-xs leading-snug text-normal shadow-lg'

const EDITABLE_NOTE_CLASS =
  'group/note focus-ring relative flex max-w-[170px] cursor-pointer items-start gap-1.5 rounded-xl border border-subtle bg-primary px-3 py-2 text-left text-ds-xs leading-snug text-normal shadow-lg transition-colors hover:border-normal'

const MUSIC_CLASS =
  'relative max-w-[170px] rounded-xl border border-subtle bg-primary px-2.5 py-1.5 shadow-lg'

function BubbleContent({
  note,
  placeholder,
  onAdd,
  onEdit,
  onQuickOpen,
  triggerRef
}: {
  note?: string
  placeholder: string
  onAdd?: () => void
  onEdit?: (spot: CardSpot) => void
  onQuickOpen?: () => void
  triggerRef?: Ref<HTMLButtonElement>
}): React.JSX.Element | null {
  if (onQuickOpen) {
    if (note) {
      return (
        <button
          ref={triggerRef}
          type="button"
          onClick={onQuickOpen}
          aria-label="Editar nota"
          title="Editar nota"
          className={EDITABLE_NOTE_CLASS}
        >
          <span className="min-w-0 break-words">{note}</span>
          <PencilIcon
            size={12}
            className="mt-0.5 shrink-0 text-muted transition-opacity [@media(hover:hover)]:opacity-60 [@media(hover:hover)]:group-hover/note:opacity-100 [@media(hover:hover)]:group-focus-visible/note:opacity-100"
          />
        </button>
      )
    }
    return (
      <button ref={triggerRef} type="button" onClick={onQuickOpen} className={EMPTY_BUBBLE_CLASS}>
        <PlusIcon size={12} className="shrink-0 text-muted" />
        {placeholder}
      </button>
    )
  }
  if (note) {
    return (
      <EditableSpot spot="note" onEdit={onEdit} className="rounded-xl">
        <p className={NOTE_TEXT_CLASS}>{note}</p>
      </EditableSpot>
    )
  }
  if (!onAdd) return null
  return (
    <button type="button" onClick={onAdd} className={EMPTY_BUBBLE_CLASS}>
      <PlusIcon size={12} className="shrink-0 text-muted" />
      {placeholder}
    </button>
  )
}

function MusicBubble({ music }: { music?: NoteMusic | null }): React.JSX.Element | null {
  if (!music) return null
  return (
    <div className={MUSIC_CLASS}>
      <NoteMusicPlayer music={music} />
    </div>
  )
}

/**
 * Nota: o balão ao lado da foto, como no Discord. No próprio perfil sem nota,
 * o convite para adicionar uma; com `quickNote`, clica e edita direto ali.
 */
export default function CardNote({
  note,
  music,
  onAdd,
  onEdit,
  quickNote,
  placeholder = 'Adicionar uma nota'
}: CardNoteProps): React.JSX.Element | null {
  const scopeKey = quickNote ? noteScopeKey(quickNote.scope) : ''
  const [editingScope, setEditingScope] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const canQuickEdit = Boolean(quickNote && !onEdit)
  const editing = canQuickEdit && editingScope === scopeKey

  const closeEditor = (): void => {
    setEditingScope(null)
    triggerRef.current?.focus()
  }

  const visible = [note, music, onAdd, canQuickEdit].some(Boolean)
  if (!visible) return null

  return (
    <div className="pointer-events-auto relative mt-[38px] flex min-w-0 flex-col items-start gap-1">
      <span
        aria-hidden="true"
        className="absolute -left-2.5 top-1 h-3 w-3 rounded-full border border-subtle bg-primary"
      />
      <span
        aria-hidden="true"
        className="absolute -left-4 -top-0.5 h-1.5 w-1.5 rounded-full border border-subtle bg-primary"
      />
      <BubbleContent
        note={note}
        placeholder={placeholder}
        onAdd={onAdd}
        onEdit={onEdit}
        triggerRef={triggerRef}
        onQuickOpen={
          canQuickEdit
            ? () => setEditingScope((current) => (current === scopeKey ? null : scopeKey))
            : undefined
        }
      />
      <MusicBubble music={music} />
      {editing && quickNote && (
        <CardNoteEditor
          key={scopeKey}
          initialNote={note ?? ''}
          music={music}
          musicActions={quickNote.music}
          scope={quickNote.scope}
          onSave={quickNote.onSave}
          onResetToGlobal={quickNote.onResetToGlobal}
          onClose={closeEditor}
        />
      )}
    </div>
  )
}
