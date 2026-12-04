import { Ionicons } from '@expo/vector-icons'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { sectionTitle, type MenuItem } from '../hooks/useSearchBar'
import type { FilterOption } from '../lib/searchSuggestions'

const FILTER_ICON: Record<FilterOption['key'], keyof typeof Ionicons.glyphMap> = {
  from: 'person-outline',
  in: 'chatbox-outline',
  has: 'attach',
  mentions: 'at',
  before: 'calendar-outline',
  after: 'calendar-outline',
  during: 'calendar-outline',
  authorType: 'person-outline',
  pinned: 'pin-outline'
}

function itemKey(item: MenuItem, i: number): string {
  if (item.kind === 'more') return 'more'
  if (item.kind === 'filter') return `f-${item.option.key}`
  if (item.kind === 'user') return `u-${item.user.id}`
  if (item.kind === 'channel') return `c-${item.channel.id}`
  return `v-${item.key}-${item.value}-${i}`
}

/** O que a sugestão escreve, lido pelo leitor de tela. */
function itemLabel(item: MenuItem): string {
  if (item.kind === 'more') return 'Mais filtros'
  if (item.kind === 'filter') return item.option.title
  if (item.kind === 'user') return item.user.nickname || item.user.displayName
  if (item.kind === 'channel') return item.channel.name
  return item.label
}

function Row({ icon, title, hint, avatar }: { icon?: keyof typeof Ionicons.glyphMap; title: string; hint?: string; avatar?: { name: string; uri?: string | null } }) {
  return (
    <>
      {avatar ? <Avatar name={avatar.name} uri={avatar.uri} size={24} /> : <Ionicons name={icon ?? 'search'} size={18} color={colors.textMuted} />}
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {hint ? (
          <Text style={styles.hint} numberOfLines={1}>
            {hint}
          </Text>
        ) : null}
      </View>
    </>
  )
}

function ItemView({ item }: { item: MenuItem }) {
  if (item.kind === 'more') return <Row icon="options-outline" title="Mais filtros" hint="datas, tipo de autor e mais" />
  if (item.kind === 'filter') return <Row icon={FILTER_ICON[item.option.key]} title={item.option.title} hint={item.option.hint} />
  if (item.kind === 'user') return <Row avatar={{ name: item.user.displayName, uri: item.user.avatarUrl }} title={item.user.nickname || item.user.displayName} hint={`@${item.user.username}`} />
  if (item.kind === 'channel') return <Row icon="chatbox-outline" title={`#${item.channel.name}`} />
  return <Row icon="checkmark-circle-outline" title={item.label} hint={`${item.key}:${item.value}`} />
}

/** Menu de filtros e valores embaixo do campo (Filtros, De, Menciona, Canais, Opções). */
export function SearchSuggestionList({ items, onChoose }: { items: MenuItem[]; onChoose: (item: MenuItem) => void }) {
  return (
    <FlatList
      data={items}
      keyExtractor={itemKey}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<Text style={styles.section}>{sectionTitle(items)}</Text>}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" accessibilityLabel={itemLabel(item)} onPress={() => onChoose(item)} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
          <ItemView item={item} />
        </Pressable>
      )}
    />
  )
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs, color: colors.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: 'rgba(255,255,255,0.05)' },
  texts: { flex: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
