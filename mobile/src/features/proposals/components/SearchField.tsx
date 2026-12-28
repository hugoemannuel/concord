import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'

/** Campo de busca com a lupa e o X de limpar. */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <View style={styles.box}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textFaint}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.input}
      />
      {value ? <IconButton icon="close-circle" label="Limpar busca" onPress={() => onChange('')} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, paddingLeft: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  input: { flex: 1, minHeight: MIN_TOUCH, color: colors.textNormal, fontSize: fontSize.md }
})
