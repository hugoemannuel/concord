import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { UnreadBadge } from '../../chat/components/UnreadBadge'
import { railLabel, type RailItem } from '../lib/railDms'

const SIZE = 48
const RING_GAP = 3

/**
 * Logo abaixo do ícone de DMs, como no Discord: a foto de quem está comigo numa chamada privada e a
 * de quem te mandou mensagem no privado e ainda não foi lida, com a quantidade.
 */
export function RailDms({ dms, onOpen }: { dms: RailItem[]; onOpen: (dm: RailItem) => void }) {
  return (
    <>
      {dms.map((dm) => (
        <Pressable key={dm.id} accessibilityRole="button" accessibilityLabel={railLabel(dm)} onPress={() => onOpen(dm)} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
          <Avatar name={dm.title} uri={dm.avatarUrl} size={SIZE} />
          {dm.inCall ? <InCallMark /> : null}
          <View style={styles.unread}>
            <UnreadBadge count={dm.unread} />
          </View>
        </Pressable>
      ))}
    </>
  )
}

/** Contorno verde e selo de voz: é com esta pessoa (ou grupo) que estou em chamada. */
function InCallMark() {
  return (
    <>
      <View testID="rail-call-ring" pointerEvents="none" style={styles.ring} />
      <View testID="rail-call-badge" pointerEvents="none" style={styles.voice}>
        <Ionicons name="volume-high" size={11} color={colors.white} />
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] },
  ring: { position: 'absolute', top: -RING_GAP, right: -RING_GAP, bottom: -RING_GAP, left: -RING_GAP, borderWidth: 2, borderColor: colors.green, borderRadius: radius.pill },
  voice: { position: 'absolute', right: -6, top: -6, width: 20, height: 20, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.bgTertiary, backgroundColor: colors.greenStrong, alignItems: 'center', justifyContent: 'center' },
  unread: { position: 'absolute', right: -6, bottom: -6 }
})
