import { Ionicons } from '@expo/vector-icons'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { MessageMenuAction, MessageMenuItem } from '../lib/messageMenu'

const ICONS: Record<MessageMenuAction, keyof typeof Ionicons.glyphMap> = {
  react: 'happy-outline',
  'super-react': 'sparkles-outline',
  edit: 'pencil-outline',
  reply: 'arrow-undo-outline',
  forward: 'arrow-redo-outline',
  'create-topic': 'chatbubbles-outline',
  'open-topic': 'chatbubbles-outline',
  pin: 'pin-outline',
  unpin: 'pin',
  favorite: 'star-outline',
  unfavorite: 'star',
  remind: 'alarm-outline',
  copy: 'copy-outline',
  delete: 'trash-outline',
  report: 'flag-outline'
}

interface MessageActionsSheetProps {
  groups: MessageMenuItem[][]
  /** Reações rápidas no topo; vazio = sem permissão de reagir. */
  quickReactions: readonly string[]
  /** As que eu já pus (ficam marcadas e tocar tira). */
  myReactions: string[]
  onReact: (emoji: string) => void
  onAction: (action: MessageMenuAction) => void
  onClose: () => void
}

/**
 * Menu da mensagem no celular (segurar o dedo): a folha do "Mais" da web no celular, com as reações rápidas em
 * cima e os itens em grupos; excluir por último, em vermelho.
 */
export function MessageActionsSheet({ groups, quickReactions, myReactions, onReact, onAction, onClose }: MessageActionsSheetProps) {
  const { bottom } = useSafeAreaInsets()
  const run = (fn: () => void) => () => {
    onClose()
    fn()
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar ações da mensagem" />
      <View accessibilityRole="menu" accessibilityLabel="Ações da mensagem" style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        <View style={styles.handle} />
        <ScrollView contentContainerStyle={styles.body}>
          {quickReactions.length > 0 ? (
            <View style={styles.quick}>
              {quickReactions.map((emoji) => {
                const mine = myReactions.includes(emoji)
                return (
                  <Pressable
                    key={emoji}
                    accessibilityRole="button"
                    accessibilityLabel={mine ? `Tirar reação ${emoji}` : `Reagir com ${emoji}`}
                    accessibilityState={{ selected: mine }}
                    onPress={run(() => onReact(emoji))}
                    style={({ pressed }) => [styles.quickButton, mine && styles.quickMine, pressed && styles.pressed]}
                  >
                    <Text style={styles.quickEmoji}>{emoji}</Text>
                  </Pressable>
                )
              })}
            </View>
          ) : null}
          {groups.map((group) => (
            <View key={group[0].action} style={styles.group}>
              {group.map((item, i) => (
                <Pressable
                  key={item.action}
                  accessibilityRole="menuitem"
                  onPress={run(() => onAction(item.action))}
                  style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <Ionicons name={ICONS[item.action]} size={20} color={item.danger ? colors.textDanger : colors.interactiveNormal} />
                  <Text style={[styles.label, item.danger && styles.danger]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.bgFloating,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm
  },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: radius.pill, backgroundColor: colors.borderStrong, marginBottom: spacing.md },
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  quick: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  quickButton: {
    flex: 1,
    height: 52,
    maxWidth: 72,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: 'transparent'
  },
  quickMine: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  quickEmoji: { fontSize: 26 },
  group: { backgroundColor: colors.bgSurface, borderRadius: radius.lg, overflow: 'hidden' },
  item: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderNormal },
  pressed: { backgroundColor: colors.bgAccent },
  label: { flex: 1, color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  danger: { color: colors.textDanger }
})
