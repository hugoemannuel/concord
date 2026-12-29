import { useState } from 'react'
import { Input } from '../../../../../shared/ui/Input'
import { useEditForm } from '../../../hooks/useEditForm'
import { MAX_DISPLAY_NAME, MAX_USERNAME, validateIdentityForm, type EditOutcome, type IdentityEditKind } from '../../../lib/userModeration'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

interface IdentityCopy {
  title: string
  description: string
  fieldLabel: string
  submitLabel: string
  maxLength: number
}

const IDENTITY_COPY: Record<IdentityEditKind, IdentityCopy> = {
  'alterar-username': {
    title: 'Alterar nome de usuário',
    description: 'A troca vale na hora e não conta no prazo de 7 dias da conta.',
    fieldLabel: 'Novo nome de usuário',
    submitLabel: 'Salvar @',
    maxLength: MAX_USERNAME
  },
  'alterar-nome': {
    title: 'Alterar nome de exibição',
    description: 'O novo nome aparece na hora no chat, nos servidores e no cartão de perfil.',
    fieldLabel: 'Novo nome de exibição',
    submitLabel: 'Salvar nome',
    maxLength: MAX_DISPLAY_NAME
  }
}

interface EditIdentitySheetProps extends EditSheetBase {
  kind: IdentityEditKind
  initialValue: string
  warning?: string
  onSave: (value: string, reason: string) => Promise<EditOutcome>
}

/** Trocar o @ ou o nome de exibição de uma conta. */
export function EditIdentitySheet({ kind, initialValue, onSave, ...sheet }: EditIdentitySheetProps) {
  const copy = IDENTITY_COPY[kind]
  const [value, setValue] = useState(initialValue)
  const form = useEditForm(
    (reason) => validateIdentityForm(kind, value, reason),
    (reason) => onSave(value, reason),
    sheet.onClose
  )
  const change = (next: string): void => {
    setValue(next)
    form.clearError()
  }
  return (
    <EditSheet {...sheet} title={copy.title} text={copy.description} submit={copy.submitLabel} form={form}>
      <Input
        label={copy.fieldLabel}
        value={value}
        maxLength={copy.maxLength}
        autoCapitalize={kind === 'alterar-username' ? 'none' : 'sentences'}
        autoCorrect={false}
        autoComplete="off"
        editable={!sheet.pending}
        onChangeText={change}
      />
    </EditSheet>
  )
}
