import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, radius } from '../../../../shared/theme/tokens'
import { UnreadBadge } from '../../../chat/components/UnreadBadge'
import { totalUnread, unreadLabel } from '../../../chat/lib/unreadCounts'
import { useConversationsStore } from '../../../chat/store/conversationsStore'
import { friendRequestsLabel, splitPending } from '../../../friends/lib/friendLists'
import { useFriendsStore } from '../../../friends/store/friendsStore'
import { SantaHat } from '../../../seasonal/components/SantaHat'
import { RAIL_ICON } from '../../lib/railRects'
import { RailSlot } from './RailSlot'

/** O ícone das DMs, no topo: o selo soma as mensagens não lidas e os pedidos de amizade (como no desktop). */
export function RailHome({ selected, onPress }: { selected: boolean; onPress: () => void }) {
  const unread = useConversationsStore((s) => totalUnread(s.conversations))
  const requests = useFriendsStore((s) => splitPending(s.pending).incoming.length)
  const news = [unread > 0 ? unreadLabel(unread) : null, requests > 0 ? friendRequestsLabel(requests) : null].filter(Boolean).join(', ')
  return (
    <RailSlot selected={selected} unread={news !== ''}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={news ? `Mensagens diretas, ${news}` : 'Mensagens diretas'}
        accessibilityState={{ selected }}
        onPress={onPress}
        style={({ pressed }) => [styles.item, selected && styles.selected, pressed && styles.pressed]}
      >
        <Ionicons name="chatbubble" size={24} color={selected ? colors.white : colors.textStrong} />
        <SantaHat width={28} style={styles.hat} />
        {news ? (
          <View style={styles.badge}>
            <UnreadBadge count={unread + requests} label={news} />
          </View>
        ) : null}
      </Pressable>
    </RailSlot>
  )
}

const styles = StyleSheet.create({
  item: { width: RAIL_ICON, height: RAIL_ICON, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  selected: { backgroundColor: colors.brand },
  hat: { position: 'absolute', left: -4, top: -10, transform: [{ rotate: '-12deg' }] },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] },
  badge: { position: 'absolute', right: -6, bottom: -6 }
})
