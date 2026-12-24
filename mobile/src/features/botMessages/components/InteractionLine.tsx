import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { useMessageTextInfo } from '../../chat/components/markdown/messageTextContext'
import { ProfileTap } from '../../profile/components/ProfileTap'
import type { MessageInteraction } from '../lib/types'

/** "Fulano usou /comando" acima da resposta de um bot; tocar no nome abre o perfil. */
export function InteractionLine({ interaction, onOpenProfile }: { interaction?: MessageInteraction | null; onOpenProfile?: (userId: string) => void }) {
  const user = interaction?.user
  // O apelido no servidor, como nas menções.
  const nickname = useMessageTextInfo()?.labels[user?.username?.toLowerCase() ?? '']
  if (!interaction || !user) return null
  const name = nickname || user.display_name || user.username
  return (
    <View style={styles.row}>
      <View style={styles.spine} />
      <View style={styles.name}>
        <ProfileTap userId={user.id} label={name} onOpen={onOpenProfile}>
          <Text numberOfLines={1} style={styles.person}>
            {name}
          </Text>
        </ProfileTap>
      </View>
      <Text numberOfLines={1} style={styles.used}>
        usou <Text style={styles.command}>/{interaction.command}</Text>
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: spacing.lg + spacing.xs, paddingRight: spacing.md, marginBottom: 2 },
  // A mesma curva da resposta (ReplyReference).
  spine: { width: 22, height: 10, marginTop: 8, borderLeftWidth: 2, borderTopWidth: 2, borderTopLeftRadius: 6, borderColor: colors.interactiveMuted },
  name: { flexShrink: 1 },
  person: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  // O comando aparece inteiro: quem corta é o nome.
  used: { maxWidth: '60%', color: colors.textMuted, fontSize: fontSize.sm },
  command: { color: colors.textBrand, fontWeight: '500' }
})
