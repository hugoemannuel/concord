import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { ServerRef } from '../api/salinhas'

function SideBox({ server, tone }: { server: ServerRef | null; tone: string }) {
  if (!server) {
    return (
      <View style={[styles.box, styles.empty]}>
        <View style={styles.unknown}>
          <Text style={styles.q}>?</Text>
        </View>
        <Text style={styles.muted}>Quem aceita?</Text>
      </View>
    )
  }
  return (
    <View style={[styles.box, { borderColor: tone }]}>
      <Avatar name={server.name} uri={server.icon_url} size={40} square />
      <Text numberOfLines={1} style={styles.name}>
        {server.name}
      </Text>
    </View>
  )
}

/** Os dois servidores do duelo, com o VS no meio. */
export function DuelSides({ a, b }: { a: ServerRef; b: ServerRef | null }) {
  return (
    <View style={styles.row}>
      <SideBox server={a} tone={colors.brand} />
      <Text style={styles.vs}>VS</Text>
      <SideBox server={b} tone={colors.green} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  box: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 2 },
  empty: { borderStyle: 'dashed', borderColor: colors.borderStrong },
  unknown: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.bgAccent },
  q: { color: colors.textMuted, fontSize: fontSize.md, fontWeight: '700' },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  vs: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '800' }
})
