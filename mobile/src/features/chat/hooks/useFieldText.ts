import { useCallback, useState } from 'react'
import { textDrafts } from '../store/drafts'

export interface EditingMessage {
  id: string
  content: string
}

/**
 * O texto do campo: o rascunho da sala (volta quando a pessoa reabre a sala) ou, editando, o texto da mensagem. O
 * rascunho fica guardado enquanto se edita. Sem sala (post novo de fórum), o texto é só da tela.
 */
export function useFieldText(room: string | null, editing: EditingMessage | null = null): [string, (text: string) => void] {
  const draft = textDrafts.use(room)
  const [local, setLocal] = useState('')
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null)
  // Saiu da edição: o que estava sendo editado não volta se a mesma mensagem for editada de novo.
  if (!editing && edit) setEdit(null)

  const editingId = editing?.id ?? null
  const set = useCallback(
    (text: string) => {
      if (editingId) setEdit({ id: editingId, text })
      else if (room) textDrafts.update(room, text)
      else setLocal(text)
    },
    [room, editingId]
  )
  if (editing) return [edit?.id === editing.id ? edit.text : editing.content, set]
  return [room ? draft : local, set]
}
