import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'

/** − valor + (quem chama trava nos limites). */
export function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View accessibilityLabel={label} style={styles.box}>
      <IconButton icon="remove" label={`Diminuir ${label.toLowerCase()}`} onPress={onMinus} />
      <Text accessibilityLiveRegion="polite" style={styles.value}>
        {value}
      </Text>
      <IconButton icon="add" label={`Aumentar ${label.toLowerCase()}`} onPress={onPlus} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: radius.md, backgroundColor: colors.bgAccent },
  value: { minWidth: 48, textAlign: 'center', color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' }
})
