import { useState } from 'react'
import { resetMyServerNote, saveMyNote } from '../../lib/myNote'
import { noteScopeKey, type NoteScope } from '../../lib/noteEditor'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import { noteMusicTarget } from '../../../noteMusic/lib/target'
import { CardNoteEditor } from './CardNoteEditor'

export interface NoteEditing {
  scope: NoteScope
  key: string
  open: boolean
  /** Tocar na nota abre e fecha a edição; undefined quando não dá para editar. */
  toggle?: () => void
  close: () => void
}

/** A edição rápida da minha nota no cartão; trocar de escopo (perfil geral ou servidor) fecha a que estava aberta. */
export function useNoteEditing(scope: NoteScope | undefined): NoteEditing {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const active: NoteScope = scope ?? { kind: 'global' }
  const key = noteScopeKey(active)
  return {
    scope: active,
    key,
    open: scope !== undefined && openKey === key,
    toggle: scope && (() => setOpenKey((current) => (current === key ? null : key))),
    close: () => setOpenKey(null)
  }
}

export function QuickNote({ note, music, editing }: { note: string; music?: NoteMusic | null; editing: NoteEditing }) {
  if (!editing.open) return null
  const { scope } = editing
  return (
    <CardNoteEditor
      key={editing.key}
      initialNote={note.trim()}
      music={music}
      musicTarget={(draft) => noteMusicTarget(scope, draft, note)}
      scope={scope}
      onSave={(text) => saveMyNote(text, scope)}
      onResetToGlobal={scope.kind === 'server' ? () => resetMyServerNote(scope.serverId) : undefined}
      onClose={editing.close}
    />
  )
}
