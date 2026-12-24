import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { useEventAccess } from '../../../events/hooks/useEventAccess'
import { appServerSections } from '../../lib/appServerSettings'
import { usePendingCount } from '../../../joinrequests/hooks/usePendingCount'
import { useServerReportsCount } from '../../../reports/hooks/useServerReportsCount'
import type { ServerSettingsSectionId } from '../../lib/serverSettingsNav'
import { useServersStore } from '../../store/serversStore'

interface ServerSettingsHomeProps {
  serverId: string
  onBack: () => void
  onOpenSection: (id: ServerSettingsSectionId) => void
}

/** Configurações do servidor no celular: as seções que a pessoa pode abrir (uma por tela, como no Discord mobile). */
export function ServerSettingsHome({ serverId, onBack, onOpenSection }: ServerSettingsHomeProps) {
  const name = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name)
  const access = useServerSettingsAccess(serverId)
  const sections = appServerSections(access.perms, access.isOwner, useEventAccess(serverId)?.configure)
  const pending = usePendingCount(serverId, sections.some((s) => s.id === 'join-requests'))
  const reports = useServerReportsCount(serverId, sections.some((s) => s.id === 'reports'))
  const badge = (id: ServerSettingsSectionId): number => {
    if (id === 'join-requests') return pending
    if (id === 'reports') return reports
    return 0
  }
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>
            Configurações do servidor
          </Text>
          {name ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {name}
            </Text>
          ) : null}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {sections.length === 0 ? (
          <Text style={styles.empty}>Você não tem permissão para mudar as configurações deste servidor.</Text>
        ) : (
          <View style={styles.list}>
            {sections.map((s) => (
              <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={badge(s.id) > 0 ? `${s.label}, ${badge(s.id)} pendentes` : s.label} onPress={() => onOpenSection(s.id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Text style={styles.rowText}>{s.label}</Text>
                {badge(s.id) > 0 ? <Text style={styles.badge}>{badge(s.id)}</Text> : null}
                <Ionicons name="chevron-forward" size={18} color={colors.interactiveNormal} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  titles: { flex: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs },
  content: { padding: spacing.lg, gap: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fontSize.md },
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  rowText: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  badge: { minWidth: 20, marginRight: spacing.sm, paddingHorizontal: 6, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.redStrong, color: colors.white, fontSize: fontSize.xs, fontWeight: '700', textAlign: 'center', lineHeight: 20 }
})
