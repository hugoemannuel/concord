import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Tag } from '../../../team/components/kit/Blocks'
import type { Plugin, PluginIconName } from '../../api/plugins'
import { pluginStatus } from '../../lib/pluginStatus'

const ICONS: Record<PluginIconName, keyof typeof Ionicons.glyphMap> = {
  'quebra-cabeca': 'extension-puzzle-outline',
  enquete: 'list-outline',
  relogio: 'time-outline',
  dado: 'dice-outline',
  estrela: 'star-outline',
  jogo: 'game-controller-outline',
  bola: 'football-outline',
  musica: 'musical-notes-outline',
  calendario: 'calendar-outline',
  grafico: 'stats-chart-outline'
}

/** Ícone, nome, descrição, autor e em que pé o plugin está. */
export function PluginHeading({ plugin }: { plugin: Plugin }) {
  const { label, tone } = pluginStatus(plugin)
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Ionicons name={ICONS[plugin.icon] ?? 'extension-puzzle-outline'} size={20} color={colors.textNormal} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name}>{plugin.name}</Text>
        <Text style={styles.text}>{plugin.description}</Text>
        <Text style={styles.muted}>por @{plugin.author_username}</Text>
        <View style={styles.row}>
          <Tag label={label} tone={tone} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: veil(0.08) },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs }
})
