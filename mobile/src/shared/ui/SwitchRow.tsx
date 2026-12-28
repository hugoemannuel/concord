import { StyleSheet, Switch, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'
import { Touchable } from './Touchable'

interface SwitchRowProps {
  title: string
  description?: string
  value: boolean
  onChange: (value: boolean) => void
  /** Travado (ex.: permissão que a pessoa não pode dar). */
  disabled?: boolean
}

/** Linha de configuração com interruptor (igual ao Toggle das configurações do desktop): a linha toda responde ao toque. */
export function SwitchRow({ title, description, value, onChange, disabled = false }: SwitchRowProps) {
  return (
    // Só o toque: para o leitor de tela e o teclado, o controle é o Switch.
    <Touchable accessible={false} focusable={false} disabled={disabled} onPress={() => onChange(!value)} style={styles.row}>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Switch accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.interactiveMuted }} thumbColor={colors.white} />
    </Touchable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, borderRadius: radius.md },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.textNormal, fontSize: fontSize.md, fontWeight: '500' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
