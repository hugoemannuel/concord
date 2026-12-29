import { Pressable, ScrollView, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { UnreadBadge } from '../../chat/components/UnreadBadge'
import { friendRequestsLabel } from '../lib/friendLists'

export type FriendsTab = 'online' | 'all' | 'pending' | 'blocked' | 'add'

// "Adicionar amigo" não é aba: é o botão do cabeçalho (nas 4 abas a largura de 360 dp basta, sem corte).
const TABS: { id: Exclude<FriendsTab, 'add'>; label: string }[] = [
  { id: 'online', label: 'Online' },
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendente' },
  { id: 'blocked', label: 'Bloqueado' }
]

interface FriendsTabsProps {
  selected: FriendsTab
  /** Pedidos que esperam a minha resposta: o número vermelho de Pendente. */
  requests: number
  onSelect: (tab: FriendsTab) => void
}

/** Abas da tela de Amigos (rolam na horizontal em telas estreitas). */
export function FriendsTabs({ selected, requests, onSelect }: FriendsTabsProps) {
  const badge = (id: FriendsTab): number => (id === 'pending' ? requests : 0)
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.scroll}>
      {TABS.map((tab) => (
        <Pressable
          key={tab.id}
          accessibilityRole="tab"
          accessibilityLabel={badge(tab.id) > 0 ? `${tab.label}, ${friendRequestsLabel(requests)}` : tab.label}
          accessibilityState={{ selected: selected === tab.id }}
          onPress={() => onSelect(tab.id)}
          style={({ pressed }) => [styles.tab, (pressed || selected === tab.id) && styles.selected]}
        >
          <Text style={[styles.text, selected === tab.id && styles.selectedText]}>{tab.label}</Text>
          <UnreadBadge count={badge(tab.id)} label={friendRequestsLabel(requests)} />
        </Pressable>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  tabs: { gap: spacing.xs, padding: spacing.sm },
  tab: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  selected: { backgroundColor: colors.bgAccent },
  text: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  selectedText: { color: colors.textStrong }
})
