import { useState } from 'react'
import { resetMyServerNote, saveMyNote } from '../../lib/myNote'
import { noteScopeKey, type NoteScope } from '../../lib/noteEditor'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import { NoteMusicSheet } from '../../../noteMusic/components/NoteMusicSheet'
import { noteMusicTarget, type NoteMusicTarget } from '../../../noteMusic/lib/target'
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
  const { scope } = editing
  // A folha mora fora do editor: salvar o texto num servidor troca o escopo e fecha o editor antes de a música subir.
  const [picking, setPicking] = useState<NoteMusicTarget | null>(null)
  const closeSheet = (): void => setPicking(null)
  return (
    <>
      {editing.open ? (
        <CardNoteEditor
          key={editing.key}
          initialNote={note.trim()}
          music={music}
          onPickMusic={(draft) => setPicking(noteMusicTarget(scope, draft, note))}
          onRemoveMusic={() => noteMusicTarget(scope, note, note).remove()}
          scope={scope}
          onSave={(text) => saveMyNote(text, scope)}
          onResetToGlobal={scope.kind === 'server' ? () => resetMyServerNote(scope.serverId) : undefined}
          onClose={editing.close}
        />
      ) : null}
      {picking ? <NoteMusicSheet target={picking} onSaved={editing.close} onClose={closeSheet} /> : null}
    </>
  )
}
