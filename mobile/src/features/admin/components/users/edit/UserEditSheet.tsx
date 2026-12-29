import type { UserDetail } from '../../../api/admin'
import type { UserEditRunner } from '../../../hooks/useUserEdit'
import { personName } from '../../../lib/accounts'
import { allProfileEmpty, identityInitialValue, isIdentityEdit, profileCleanOptions, toggleCleanItem, validateCleanForm, type UserEditKind } from '../../../lib/userModeration'
import { CleanItemsSheet } from '../../moderation/CleanItemsSheet'
import { EditEmailSheet } from './EditEmailSheet'
import { EditIdentitySheet } from './EditIdentitySheet'

interface UserEditSheetProps {
  kind: UserEditKind
  user: UserDetail
  edit: UserEditRunner
  onClose: () => void
}

/** A folha da edição escolhida: @, nome, e-mail ou limpar o perfil. */
export function UserEditSheet({ kind, user, edit, onClose }: UserEditSheetProps) {
  const base = { subject: `Conta: ${personName(user)} (@${user.username})`, pending: edit.pending !== null, onClose }
  const warning = user.team ? 'Esta conta é do time.' : undefined
  if (isIdentityEdit(kind)) {
    const save = kind === 'alterar-username' ? edit.changeUsername : edit.changeDisplayName
    return <EditIdentitySheet {...base} kind={kind} initialValue={identityInitialValue(kind, user)} warning={warning} onSave={save} />
  }
  if (kind === 'alterar-email') return <EditEmailSheet {...base} currentEmail={user.email} onSave={edit.changeEmail} />
  return (
    <CleanItemsSheet
      {...base}
      title="Limpar itens do perfil"
      text="Escolha o que remover do perfil global desta conta."
      warning={warning}
      options={profileCleanOptions(user.profile)}
      allEmpty={allProfileEmpty(user.profile)}
      toggle={toggleCleanItem}
      validate={validateCleanForm}
      onSave={edit.cleanProfile}
    />
  )
}
