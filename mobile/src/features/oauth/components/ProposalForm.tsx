import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { TextLink } from '../../../shared/ui/TextLink'
import type { User } from '../../auth/store/authStore'
import type { Proposal } from '../api/authorization'
import { PermissionPicker } from './PermissionPicker'
import { ProposalOrigin } from './ProposalOrigin'

export interface ProposalFormProps {
  user: User
  granted: string[]
  sending: 'approve' | 'deny' | null
  notice: string | null
  onToggle: (id: string) => void
  onDecide: (approve: boolean) => void
  onSwitchAccount: () => void
}

function Account({ user, disabled, onSwitch }: { user: User; disabled: boolean; onSwitch: () => void }) {
  const name = user.display_name || user.username
  return (
    <View style={styles.account}>
      <Avatar name={name} uri={user.avatar_url} size={40} />
      <View style={styles.accountTexts}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text numberOfLines={1} style={styles.muted}>
          @{user.username}
        </Text>
        {disabled ? null : <TextLink title="Trocar de conta" onPress={onSwitch} />}
      </View>
    </View>
  )
}

/** O pedido para responder: quem pede, a conta, as permissões e a decisão. */
export function ProposalForm({ proposal, user, granted, sending, notice, onToggle, onDecide, onSwitchAccount }: ProposalFormProps & { proposal: Proposal }) {
  const busy = sending !== null
  return (
    <View style={styles.form}>
      <ProposalOrigin proposal={proposal} />
      <Account user={user} disabled={busy} onSwitch={onSwitchAccount} />
      <PermissionPicker title="O que ele vai poder fazer" permissions={proposal.scopes} granted={granted} disabled={busy} emptyHint="Marque pelo menos uma permissão para autorizar." onToggle={onToggle} />
      <Text style={styles.muted}>{'Dá para desligar quando quiser em Configurações > IA (MCP).'}</Text>
      {notice ? (
        <Text accessibilityRole="alert" style={styles.danger}>
          {notice}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Autorizar" loading={sending === 'approve'} disabled={busy || granted.length === 0} onPress={() => onDecide(true)} />
        <Button title="Recusar" variant="secondary" loading={sending === 'deny'} disabled={busy} onPress={() => onDecide(false)} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  accountTexts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  danger: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { gap: spacing.sm }
})
