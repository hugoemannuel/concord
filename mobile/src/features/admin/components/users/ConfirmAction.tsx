import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { UserDetail } from '../../api/admin'
import { personName } from '../../lib/accounts'
import { ACTION_COPY, MAX_REASON, type UserActionKind } from '../../lib/userActions'

interface ConfirmActionProps {
  kind: UserActionKind
  user: Pick<UserDetail, 'display_name' | 'username' | 'team' | 'id' | 'avatar_url'>
  reason: string
  onReason: (reason: string) => void
  pending: boolean
  failure: string | null
  onConfirm: () => void
  onCancel: () => void
}

/** Confirmação de uma ação na conta: em quem ela cai, o que acontece e, na suspensão, o motivo. Enquanto envia, não fecha. */
export function ConfirmAction({ kind, user, reason, onReason, pending, failure, onConfirm, onCancel }: ConfirmActionProps) {
  const copy = ACTION_COPY[kind]
  return (
    <ModalSheet title={copy.title} onClose={pending ? undefined : onCancel}>
      <Text style={styles.account}>
        Conta: {personName(user)} (@{user.username})
      </Text>
      <Text style={styles.text}>{copy.effect}</Text>
      {user.team ? <Text style={styles.warning}>Esta conta é do time.</Text> : null}
      {kind === 'suspender' ? <Input label="Motivo (fica só na auditoria)" value={reason} maxLength={MAX_REASON} onChangeText={onReason} /> : null}
      {failure ? (
        <Text accessibilityRole="alert" style={styles.failure}>
          {failure}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={pending} onPress={onCancel} />
        <Button title={copy.confirm} variant={copy.danger ? 'danger' : 'primary'} loading={pending} onPress={onConfirm} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  account: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  warning: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '600' },
  failure: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
