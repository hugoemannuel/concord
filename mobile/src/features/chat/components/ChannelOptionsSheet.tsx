import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'

function Option({ icon, label, detail, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={colors.interactiveNormal} />
      <Text style={styles.label}>{label}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveMuted} />
    </Pressable>
  )
}

interface ChannelOptionsSheetProps {
  name: string
  pinCount: number
  onClose: () => void
  onOpenPins: () => void
  onOpenNotifications: () => void
}

/** "Mais opções" do canal aberto: mensagens fixadas e notificações (o menu do canal do desktop, em folha). */
export function ChannelOptionsSheet({ name, pinCount, onClose, onOpenPins, onOpenNotifications }: ChannelOptionsSheetProps) {
  return (
    <ModalSheet title={`#${name}`} onClose={onClose}>
      <View style={styles.list}>
        <Option icon="pin-outline" label="Mensagens fixadas" detail={pinCount > 0 ? String(pinCount) : undefined} onPress={onOpenPins} />
        <Option icon="notifications-outline" label="Notificações" onPress={onOpenNotifications} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  option: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  detail: { color: colors.textMuted, fontSize: fontSize.sm }
})
