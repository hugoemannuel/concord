import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'

/** A busca do topo das Configurações. */
export function SettingsSearch({ query, onQuery }: { query: string; onQuery: (query: string) => void }) {
  return (
    <View style={styles.box}>
      <Ionicons name="search" size={18} color={colors.interactiveNormal} />
      <TextInput
        accessibilityLabel="Buscar nas configurações"
        placeholder="Buscar"
        placeholderTextColor={colors.textFaint}
        value={query}
        onChangeText={onQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.input}
      />
      {query ? <IconButton icon="close-circle" label="Limpar busca" onPress={() => onQuery('')} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, color: colors.textStrong, fontSize: fontSize.md }
})
