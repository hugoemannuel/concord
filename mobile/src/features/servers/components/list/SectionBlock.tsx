import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import type { ChannelCategory } from '../../api/channels'
import { useCollapsedCategories } from '../../hooks/useCollapsedCategories'
import { isPrivateCategory } from '../../lib/categoryPrivacy'
import type { ChannelSection } from '../../lib/channelSections'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServerRolesStore } from '../../store/serverRolesStore'

interface CategoryHeaderProps {
  serverId: string
  category: ChannelCategory
  collapsed: boolean
  onToggle: () => void
  /** Só quem gerencia canais; os outros, ao segurar, têm o menu de recolher. */
  onManage?: (category: ChannelCategory) => void
}

/** O título da categoria (o CategoryHeader do desktop): tocar recolhe ou abre, segurar abre o menu. */
function CategoryHeader({ serverId, category, collapsed, onToggle, onManage }: CategoryHeaderProps) {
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
        onPress={onToggle}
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
}

interface SectionBlockProps {
  serverId?: string
  section: ChannelSection
  /** Sem ela, é a lista dos canais soltos ou por tipo: não recolhe. */
  category?: ChannelCategory
  onManage?: (category: ChannelCategory) => void
  children: ReactNode
}

/** Uma seção da lista de canais: o título e os canais, escondidos quando a categoria está recolhida. */
export function SectionBlock({ serverId, section, category, onManage, children }: SectionBlockProps) {
  const { isCollapsed, toggle } = useCollapsedCategories(serverId)
  if (!category) {
    return (
      <View>
        {section.title ? <Text style={styles.section}>{section.title}</Text> : null}
        {children}
      </View>
    )
  }
  const collapsed = isCollapsed(category.id)
  return (
    <View>
      <CategoryHeader serverId={serverId ?? ''} category={category} collapsed={collapsed} onToggle={() => toggle(category.id)} onManage={onManage} />
      {collapsed ? null : children}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  toggle: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  title: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', padding: spacing.sm }
})
