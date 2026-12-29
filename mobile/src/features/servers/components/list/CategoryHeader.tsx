import { Ionicons } from '@expo/vector-icons'
import { memo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import type { ChannelCategory } from '../../api/channels'
import { isPrivateCategory } from '../../lib/categoryPrivacy'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServerRolesStore } from '../../store/serverRolesStore'

interface CategoryHeaderProps {
  serverId: string
  category: ChannelCategory
  collapsed: boolean
  onToggle: (categoryId: string) => void
  /** Só quem gerencia canais; os outros, ao segurar, têm o menu de recolher. */
  onManage?: (category: ChannelCategory) => void
}

/** O título da categoria (o CategoryHeader do desktop): tocar recolhe ou abre, segurar abre o menu. */
export const CategoryHeader = memo(function CategoryHeader({ serverId, category, collapsed, onToggle, onManage }: CategoryHeaderProps) {
  const everyoneId = useServerRolesStore((s) => s.byServer[serverId]?.find((r) => r.is_default)?.id)
  const { open } = useChannelEditorStore.getState()
  const openMenu = (): void => (onManage ? onManage(category) : open({ kind: 'category-menu', serverId, category }))
  const isPrivate = isPrivateCategory(category, everyoneId)
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Categoria ${category.name}`}
        accessibilityHint="Segure para as opções"
        accessibilityState={{ expanded: !collapsed }}
        onPress={() => onToggle(category.id)}
        onLongPress={openMenu}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <Ionicons name={collapsed ? 'chevron-forward' : 'chevron-down'} size={14} color={colors.textMuted} />
        <Text style={styles.title} numberOfLines={1}>
          {category.name}
        </Text>
        {isPrivate ? <Ionicons name="lock-closed" size={12} color={colors.textMuted} accessibilityLabel="Categoria privada" /> : null}
      </Pressable>
      {onManage ? <IconButton icon="add" label={`Criar canal em ${category.name}`} onPress={() => open({ kind: 'create-channel', serverId, categoryId: category.id })} /> : null}
    </View>
  )
})

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  toggle: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  title: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' }
})
