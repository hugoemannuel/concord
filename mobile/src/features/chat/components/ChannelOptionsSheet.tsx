import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'

export function SheetOption({ icon, label, detail, danger = false, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; detail?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={danger ? colors.textDanger : colors.interactiveNormal} />
      <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      <Ionicons name="chevron-forward" size={18} color={colors.interactiveMuted} />
    </Pressable>
  )
}

interface ChannelOptionsSheetProps {
  title: string
  pinCount: number
  onClose: () => void
  onOpenPins: () => void
  onOpenNotifications: () => void
  /** Opções a mais (as do tópico). */
  children?: ReactNode
}

/** "Mais opções" do canal aberto: mensagens fixadas e notificações (o menu do canal do desktop, em folha). */
export function ChannelOptionsSheet({ title, pinCount, onClose, onOpenPins, onOpenNotifications, children }: ChannelOptionsSheetProps) {
  return (
    <ModalSheet title={title} onClose={onClose}>
      <View style={styles.list}>
        <SheetOption icon="pin-outline" label="Mensagens fixadas" detail={pinCount > 0 ? String(pinCount) : undefined} onPress={onOpenPins} />
        <SheetOption icon="notifications-outline" label="Notificações" onPress={onOpenNotifications} />
        {children}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  option: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  danger: { color: colors.textDanger },
  detail: { color: colors.textMuted, fontSize: fontSize.sm }
})
