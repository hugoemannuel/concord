import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { useAuthStore } from '../../auth/store/authStore'
import { useActivityStore } from '../store/activityStore'
import { PhoneActivitySettings } from './PhoneActivitySettings'
import { ProfileActivities } from './ProfileActivities'

/**
 * Configurações → Atividade: o que os outros veem agora e o que este celular mostra (ADR 0164). O que o computador
 * mostra se escolhe lá: as escolhas ficam em cada aparelho.
 */
export function ActivitySection() {
  const user = useAuthStore((s) => s.user)
  const active = useActivityStore((s) => Boolean(user && s.byUser[user.id]))
  if (!user) return null
  const name = user.display_name || user.username
  return (
    <View style={styles.section}>
      <SettingsBlock title="Como os outros te veem">
        <View style={styles.card}>
          <View style={styles.who}>
            <Avatar name={name} uri={user.avatar_url} size={40} />
            <View style={styles.names}>
              <Text numberOfLines={1} style={styles.name}>
                {name}
              </Text>
              <Text numberOfLines={1} style={styles.muted}>
                @{user.username}
              </Text>
            </View>
          </View>
          <ProfileActivities userId={user.id} />
          {active ? null : <Text style={styles.muted}>Nada aparece agora: para os outros você está só online.</Text>}
        </View>
      </SettingsBlock>
      <PhoneActivitySettings />
      <Text style={styles.note}>O que aparece quando você está no computador se escolhe lá, na Salinha do computador, em Configurações, Atividade.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  names: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
