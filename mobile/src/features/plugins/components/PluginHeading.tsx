import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { Plugin } from '../api/plugins'
import { pluginIcon } from '../lib/pluginIcon'
import { UnverifiedBadge } from './PluginBadges'

/** O quadrinho com o ícone do plugin. */
export function PluginIcon({ icon }: { icon: Plugin['icon'] }) {
  return (
    <View style={styles.icon}>
      <Ionicons name={pluginIcon(icon)} size={20} color={colors.textBrand} />
    </View>
  )
}

interface PluginHeadingProps {
  plugin: Pick<Plugin, 'name' | 'description' | 'icon' | 'author_username' | 'source' | 'status'>
  /** Selos depois do nome; sem eles, o "Não verificado" quando couber. */
  children?: ReactNode
}

/** Ícone, nome, autor e descrição de um plugin. */
export function PluginHeading({ plugin, children }: PluginHeadingProps) {
  return (
    <View style={styles.row}>
      <PluginIcon icon={plugin.icon} />
      <View style={styles.texts}>
        <View style={styles.nameLine}>
          <Text style={styles.name}>{plugin.name}</Text>
          {children ?? <UnverifiedBadge plugin={plugin} />}
        </View>
        <Text style={styles.description}>{plugin.description}</Text>
        <Text numberOfLines={1} style={styles.author}>
          por @{plugin.author_username}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  description: { color: colors.textSecondary, fontSize: fontSize.sm },
  author: { color: colors.textMuted, fontSize: fontSize.xs }
})
