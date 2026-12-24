import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'
import { inviteLink } from '../../servers/lib/inviteLink'
import type { InviteLink } from '../api/inviteLinks'
import { expiryLabel, usesLabel } from '../lib/inviteOptions'

interface ActiveInviteListProps {
  links: InviteLink[]
  now: number
  /** Quem gerencia vê de quem é cada um; na lista dos meus, não precisa. */
  showCreator: boolean
  onRevoke: (linkId: string) => Promise<unknown>
}

/** Os convites ativos: o código, quem criou, os usos, quando vence, copiar e revogar. */
export function ActiveInviteList({ links, now, showCreator, onRevoke }: ActiveInviteListProps) {
  const [revoking, setRevoking] = useState<InviteLink | null>(null)
  return (
    <View style={styles.list}>
      {links.map((link) => (
        <View key={link.id} style={styles.row}>
          <View style={styles.texts}>
            <Text numberOfLines={1} style={styles.code}>
              {link.code}
            </Text>
            <Text style={styles.meta}>{[showCreator ? `Criado por ${link.creator_name}` : '', usesLabel(link), expiryLabel(link.expires_at, now)].filter(Boolean).join(' · ')}</Text>
          </View>
          <IconButton icon="copy-outline" label={`Copiar o link ${link.code}`} onPress={() => void copyText(inviteLink(link.code))} />
          <IconButton icon="trash-outline" label={`Revogar o convite ${link.code}`} onPress={() => setRevoking(link)} />
        </View>
      ))}
      {revoking ? (
        <ConfirmSheet
          title="Revogar convite?"
          confirmLabel="Revogar convite"
          onConfirm={async () => {
            await onRevoke(revoking.id)
          }}
          onClose={() => setRevoking(null)}
        >
          O link para de funcionar na hora. Quem já entrou por ele continua no servidor.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm, paddingLeft: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  texts: { flex: 1, minWidth: 0 },
  code: { color: colors.textStrong, fontFamily: 'monospace', fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs }
})
