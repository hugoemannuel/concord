import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import type { Friend, MutualServer } from '../../friends/api/friends'
import type { ProfileTab, ProfileTabItem } from '../lib/profileTabs'

/** Barra de abas da tela de perfil: Sobre mim, Servidores em comum e Amigos em comum. */
export function ProfileTabStrip({
  tabs,
  active,
  onSelect
}: {
  tabs: ProfileTabItem[]
  active: ProfileTab
  onSelect: (tab: ProfileTab) => void
}) {
  if (tabs.length <= 1) return null
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.tabRow}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(tab.id)}
            style={[styles.tab, selected && styles.tabActive]}
          >
            <Text style={[styles.tabText, selected && styles.tabTextActive]}>{tab.label}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

function EmptyBox({ message }: { message: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  )
}

/** Lista de servidores em comum: tocar abre o servidor. */
export function MutualServersList({
  servers,
  loading,
  onSelect
}: {
  servers: MutualServer[]
  loading: boolean
  onSelect?: (serverId: string) => void
}) {
  if (loading) return <ActivityIndicator color={colors.brand} style={styles.loader} />
  if (servers.length === 0) return <EmptyBox message="Nenhum servidor em comum." />
  return (
    <View style={styles.list}>
      {servers.map((sv) => {
        const icon = mediaSrc(sv.icon_url, { animate: false })
        return (
          <Pressable
            key={sv.id}
            accessibilityRole="button"
            accessibilityLabel={`Abrir servidor ${sv.name}`}
            onPress={() => onSelect?.(sv.id)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            {icon ? (
              <Image source={{ uri: icon }} style={styles.serverIcon} />
            ) : (
              <View style={[styles.serverIcon, styles.serverFallback]}>
                <Text style={styles.serverInitial}>{sv.name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <Text numberOfLines={1} style={styles.rowTitle}>
              {sv.name}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Lista de amigos em comum: tocar abre o perfil da pessoa. */
export function MutualFriendsList({
  friends,
  loading,
  onSelect
}: {
  friends: Friend[]
  loading: boolean
  onSelect?: (userId: string) => void
}) {
  if (loading) return <ActivityIndicator color={colors.brand} style={styles.loader} />
  if (friends.length === 0) return <EmptyBox message="Nenhum amigo em comum." />
  return (
    <View style={styles.list}>
      {friends.map((f) => {
        const name = f.display_name || f.username
        return (
          <Pressable
            key={f.id}
            accessibilityRole="button"
            accessibilityLabel={`Ver perfil de ${name}`}
            onPress={() => onSelect?.(f.id)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <Avatar name={name} uri={f.avatar_url} size={36} />
            <View style={styles.rowText}>
              <Text numberOfLines={1} style={styles.rowTitle}>
                {name}
              </Text>
              {f.username ? (
                <Text numberOfLines={1} style={styles.rowSub}>
                  @{f.username}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  tabRow: { gap: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle, paddingBottom: spacing.xs },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  tabActive: { backgroundColor: colors.bgSecondary },
  tabText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textMuted },
  tabTextActive: { color: colors.textStrong },
  list: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgSecondary
  },
  rowPressed: { opacity: 0.75 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textStrong },
  rowSub: { fontSize: fontSize.xs, color: colors.textMuted },
  serverIcon: { width: 36, height: 36, borderRadius: radius.md },
  serverFallback: { backgroundColor: colors.bgTertiary, alignItems: 'center', justifyContent: 'center' },
  serverInitial: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textStrong },
  empty: { padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.bgSecondary, alignItems: 'center' },
  emptyText: { fontSize: fontSize.sm, color: colors.textMuted },
  loader: { paddingVertical: spacing.lg }
})
