import { useState } from 'react'
import { View } from 'react-native'
import { Input } from '../../../../../shared/ui/Input'
import { SwitchRow } from '../../../../../shared/ui/SwitchRow'
import { useEditForm } from '../../../hooks/useEditForm'
import type { UserEditRunner } from '../../../hooks/useUserEdit'
import { validateEmailForm } from '../../../lib/userModeration'
import { EditSheet, type EditSheetBase } from '../../moderation/EditSheet'

interface EditEmailSheetProps extends EditSheetBase {
  currentEmail: string
  onSave: UserEditRunner['changeEmail']
}

/** Trocar o e-mail de uma conta (o atual aparece apagado no campo). */
export function EditEmailSheet({ currentEmail, onSave, ...sheet }: EditEmailSheetProps) {
  const [email, setEmail] = useState('')
  const [verified, setVerified] = useState(true)
  const [revokeSessions, setRevokeSessions] = useState(false)
  const form = useEditForm(
    (reason) => validateEmailForm(email, reason),
    (reason) => onSave(email, verified, revokeSessions, reason),
    sheet.onClose
  )
  const change = (next: string): void => {
    setEmail(next)
    form.clearError()
  }
  return (
    <EditSheet
      {...sheet}
      title="Alterar e-mail da conta"
      text="Se não marcar como verificado, a conta recebe um link de confirmação no novo endereço."
      submit="Salvar e-mail"
      form={form}
    >
      <Input
        label="Novo e-mail"
        value={email}
        placeholder={currentEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        editable={!sheet.pending}
        onChangeText={change}
      />
      <View>
        <SwitchRow title="Marcar e-mail como verificado" value={verified} disabled={sheet.pending} onChange={setVerified} />
        <SwitchRow title="Encerrar todas as sessões da conta" value={revokeSessions} disabled={sheet.pending} onChange={setRevokeSessions} />
      </View>
    </EditSheet>
  )
}
