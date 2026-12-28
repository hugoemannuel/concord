import { useState } from 'react'
import { Input } from '../../../../../shared/ui/Input'
import { useEditForm } from '../../../hooks/useEditForm'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { MAX_SERVER_NAME, validateRenameForm } from '../../../lib/serverActions'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

interface RenameServerSheetProps extends EditSheetBase {
  initialName: string
  onSave: ServerActionRunner['rename']
}

/** Trocar o nome do servidor. */
export function RenameServerSheet({ initialName, onSave, ...sheet }: RenameServerSheetProps) {
  const [name, setName] = useState(initialName)
  const form = useEditForm(
    (reason) => validateRenameForm(name, reason),
    (reason) => onSave(name, reason),
    sheet.onClose
  )
  const change = (next: string): void => {
    setName(next)
    form.clearError()
  }
  return (
    <EditSheet {...sheet} title="Renomear servidor" submit="Salvar nome" form={form}>
      <Input label="Novo nome do servidor" value={name} maxLength={MAX_SERVER_NAME} autoComplete="off" editable={!sheet.pending} onChangeText={change} />
    </EditSheet>
  )
}
