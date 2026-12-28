import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Section } from '../../../team/components/kit/Blocks'
import { Notice } from '../../../team/components/kit/LoadPane'
import type { UserDetail, UserRow } from '../../api/admin'
import { useUserAction } from '../../hooks/useUserAction'
import { useUserEdit } from '../../hooks/useUserEdit'
import { ACTION_COPY, noActionsReason, visibleActions, type UserActionKind } from '../../lib/userActions'
import { EDIT_LABELS, visibleEditActions, type UserEditKind } from '../../lib/userModeration'
import { ConfirmAction } from './ConfirmAction'
import { UserEditSheet } from './edit/UserEditSheet'

interface UserActionsProps {
  user: UserDetail
  myId: string | null
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onDone: (kind: UserActionKind) => void
  /** Editou a conta: o que mudou na linha da busca. */
  onEditDone: (patch: Partial<UserRow>) => void
}

/** Os botões de edição e de ação na conta; cada um abre um formulário ou pede confirmação antes. */
export function UserActions({ user, myId, busy, onDone, onEditDone }: UserActionsProps) {
  const [confirming, setConfirming] = useState<UserActionKind | null>(null)
  const [editing, setEditing] = useState<UserEditKind | null>(null)
  const [reason, setReason] = useState('')
  const { pending, failure, clearFailure, run } = useUserAction(user.id, onDone)
  const edit = useUserEdit(user, onEditDone)
  const edits = visibleEditActions(user, myId)
  const blocked = edits.length === 0 ? noActionsReason(user, myId) : null
  const locked = busy || pending !== null || edit.pending !== null

  const ask = (kind: UserActionKind): void => {
    setReason('')
    clearFailure()
    setConfirming(kind)
  }
  const confirm = async (kind: UserActionKind): Promise<void> => {
    if (await run(kind, reason)) setConfirming(null)
  }

  return (
    <Section title="Ações">
      {blocked ? <Notice>{blocked}</Notice> : null}
      <View style={styles.buttons}>
        {edits.map((kind) => (
          <Button key={kind} title={EDIT_LABELS[kind]} variant="secondary" disabled={locked} onPress={() => setEditing(kind)} />
        ))}
        {visibleActions(user, myId).map((kind) => (
          <Button key={kind} title={ACTION_COPY[kind].label} variant="secondary" disabled={locked} onPress={() => ask(kind)} />
        ))}
      </View>
      {confirming ? (
        <ConfirmAction
          kind={confirming}
          user={user}
          reason={reason}
          onReason={setReason}
          pending={pending !== null}
          failure={failure}
          onConfirm={() => void confirm(confirming)}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
      {editing ? <UserEditSheet kind={editing} user={user} edit={edit} onClose={() => setEditing(null)} /> : null}
    </Section>
  )
}

const styles = StyleSheet.create({ buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
