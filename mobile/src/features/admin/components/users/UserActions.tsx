import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Section } from '../../../team/components/kit/Blocks'
import { Notice } from '../../../team/components/kit/LoadPane'
import type { UserDetail } from '../../api/admin'
import { useUserAction } from '../../hooks/useUserAction'
import { ACTION_COPY, noActionsReason, visibleActions, type UserActionKind } from '../../lib/userActions'
import { ConfirmAction } from './ConfirmAction'

interface UserActionsProps {
  user: UserDetail
  myId: string | null
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onDone: (kind: UserActionKind) => void
}

/** Os botões de ação na conta; cada um pede confirmação antes. */
export function UserActions({ user, myId, busy, onDone }: UserActionsProps) {
  const [confirming, setConfirming] = useState<UserActionKind | null>(null)
  const [reason, setReason] = useState('')
  const { pending, failure, clearFailure, run } = useUserAction(user.id, onDone)
  const blocked = noActionsReason(user, myId)
  const locked = busy || pending !== null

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
    </Section>
  )
}

const styles = StyleSheet.create({ buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
