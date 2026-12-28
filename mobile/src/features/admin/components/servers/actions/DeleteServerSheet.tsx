import { useState } from 'react'
import { Input } from '../../../../../shared/ui/Input'
import { useEditForm } from '../../../hooks/useEditForm'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { validateDeleteConfirmation, validateDeleteServerForm } from '../../../lib/serverActions'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

interface DeleteServerSheetProps extends EditSheetBase {
  serverName: string
  onDelete: ServerActionRunner['remove']
}

/** Apagar o servidor de vez: o botão só libera com o nome exato digitado. */
export function DeleteServerSheet({ serverName, onDelete, ...sheet }: DeleteServerSheetProps) {
  const [confirmation, setConfirmation] = useState('')
  const form = useEditForm(
    (reason) => validateDeleteServerForm(confirmation, serverName, reason),
    (reason) => onDelete(confirmation, reason),
    sheet.onClose
  )
  const change = (next: string): void => {
    setConfirmation(next)
    form.clearError()
  }
  return (
    <EditSheet
      {...sheet}
      title="Apagar servidor permanentemente?"
      text="Esta ação não tem volta. Canais, mensagens, cargos e arquivos do servidor serão apagados de vez."
      submit="Apagar de vez"
      tone="danger"
      locked={validateDeleteConfirmation(confirmation, serverName) !== null}
      form={form}
    >
      <Input
        label="Digite o nome do servidor para confirmar"
        value={confirmation}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        editable={!sheet.pending}
        onChangeText={change}
      />
    </EditSheet>
  )
}
