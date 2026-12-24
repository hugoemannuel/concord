import { Ionicons } from '@expo/vector-icons'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { pickerKind, type PickerKind, type PickItem } from '../lib/commandForm'
import type { PickerView } from '../lib/optionPicker'

function ItemMark({ kind, item }: { kind: PickerKind | null; item: PickItem }) {
  if (kind === 'user') return <Avatar name={item.label} uri={item.avatarUrl} size={28} />
  if (kind === 'channel') return <Text style={styles.hash}>#</Text>
  if (kind === 'role') return <Ionicons name="ellipse" size={14} color={item.color ?? colors.textMuted} />
  return null
}

/** Itens do campo em foco, em cima dos campos: o teclado não fecha ao tocar. */
export function OptionPickerList({ picker, onPick }: { picker: PickerView | null; onPick: (item: PickItem) => void }) {
  if (!picker) return null
  const kind = pickerKind(picker.option)
  if (picker.items.length === 0) return <Text style={[styles.box, styles.empty]}>Nada encontrado para “{picker.option.name}”.</Text>
  return (
    <ScrollView accessibilityLabel={`Lista de ${picker.option.name}`} keyboardShouldPersistTaps="handled" style={styles.box}>
      {picker.items.map((item) => (
        <Pressable
          key={String(item.value)}
          accessibilityRole="button"
          accessibilityLabel={item.detail ? `${item.label}, @${item.detail}` : item.label}
          onPress={() => onPick(item)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.mark}>
            <ItemMark kind={kind} item={item} />
          </View>
          <Text numberOfLines={1} style={styles.label}>
            {item.label}
          </Text>
          {item.detail ? (
            <Text numberOfLines={1} style={styles.detail}>
              @{item.detail}
            </Text>
          ) : null}
        </Pressable>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  box: { maxHeight: 188, flexGrow: 0, flexShrink: 1, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  empty: { padding: spacing.md, color: colors.textMuted, fontSize: fontSize.sm },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.bgAccent },
  mark: { minWidth: 14, alignItems: 'center' },
  hash: { color: colors.textMuted, fontSize: fontSize.md, fontWeight: '700' },
  label: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs }
})
