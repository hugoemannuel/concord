import { useRouter } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useOpenMatches } from '../hooks/useOpenMatches'
import { SALINHAS_PATH } from '../lib/matches'
import { serverMatchRows, type ServerMatchRow } from '../lib/serverMatches'
import { usePublishMatchStore } from '../store/publishMatchStore'

interface ServerMatchesViewProps {
  rows: ServerMatchRow[]
  onPublish: () => void
  onOpen: (id: string) => void
  onOpenAll: () => void
}

/** A seção sem dados (testável sem store). Some quando não há partida. */
export function ServerMatchesView({ rows, onPublish, onOpen, onOpenAll }: ServerMatchesViewProps) {
  if (rows.length === 0) return null
  return (
    <View>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          Salinhas em Jogo
        </Text>
        <IconButton icon="add" label="Publicar partida" onPress={onPublish} />
      </View>
      {rows.map((row) => (
        <Pressable key={row.id} accessibilityRole="link" accessibilityLabel={`${row.title}, ${row.sub}`} onPress={() => onOpen(row.id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.texts}>
            <Text numberOfLines={1} style={styles.name}>
              {row.title}
            </Text>
            <Text numberOfLines={1} style={styles.sub}>
              {row.sub}
            </Text>
          </View>
          {row.tag ? <Text style={styles.tag}>{row.tag}</Text> : null}
        </Pressable>
      ))}
      <Pressable accessibilityRole="link" onPress={onOpenAll} style={styles.all}>
        <Text style={styles.allText}>Ver todas as partidas</Text>
      </Pressable>
    </View>
  )
}

/** "Salinhas em Jogo" no topo da lista de canais: as partidas que importam para este servidor. */
export function ServerMatchesSection({ serverId }: { serverId: string }) {
  const router = useRouter()
  const lists = useOpenMatches()
  const rows = useMemo(() => serverMatchRows(lists, serverId), [lists, serverId])
  return (
    <ServerMatchesView
      rows={rows}
      onPublish={() => usePublishMatchStore.getState().open(serverId)}
      onOpen={(id) => router.push({ pathname: '/salinhas/[id]', params: { id } })}
      onOpenAll={() => router.push(SALINHAS_PATH)}
    />
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.sm },
  title: { flex: 1, color: colors.textLink, fontSize: fontSize.xs, fontWeight: '700' },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  sub: { color: colors.textMuted, fontSize: fontSize.xs },
  tag: { overflow: 'hidden', paddingHorizontal: spacing.xs, borderRadius: radius.sm, backgroundColor: 'rgba(88,101,242,0.2)', color: colors.textLink, fontSize: 11, fontWeight: '700' },
  all: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm },
  allText: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '600' }
})
