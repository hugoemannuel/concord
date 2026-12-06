import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { PresenceDot } from '../../friends/components/PresenceDot'
import { CHOSEN_STATUS_META, CHOSEN_STATUSES, presenceOfMe, type ChosenStatus } from '../../friends/lib/presenceStatus'

interface StatusSheetProps {
  status: ChosenStatus
  onSelect: (status: ChosenStatus) => void
  onClose: () => void
}

/** "Status": Online, Ausente, Não perturbe e Invisível (o StatusModal do desktop). */
export function StatusSheet({ status, onSelect, onClose }: StatusSheetProps) {
  const choose = (s: ChosenStatus): void => {
    onSelect(s)
    onClose()
  }
  return (
    <ModalSheet title="Status" onClose={onClose}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Status de presença" style={styles.list}>
        {CHOSEN_STATUSES.map((s) => {
          const meta = CHOSEN_STATUS_META[s]
          const selected = s === status
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityLabel={meta.label}
              accessibilityState={{ checked: selected }}
              onPress={() => choose(s)}
              style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
            >
              <View importantForAccessibility="no-hide-descendants" style={styles.dot}>
                <PresenceDot status={presenceOfMe(s)} cutout={colors.bgFloating} />
              </View>
              <View style={styles.texts}>
                <Text style={styles.label}>{meta.label}</Text>
                {meta.description ? <Text style={styles.description}>{meta.description}</Text> : null}
              </View>
            </Pressable>
          )
        })}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  option: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  selected: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  pressed: { backgroundColor: colors.bgAccent },
  dot: { width: 16, alignItems: 'center' },
  texts: { flex: 1, gap: 2 },
  label: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
