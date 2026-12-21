import { StyleSheet, View } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import { roleColors, type LookRole } from '../../lib/roleLook'

/** A bolinha da cor do cargo: uma faixa por cor no degradê e no holográfico; sem cor, só o contorno. */
export function RoleDot({ role, size = 12 }: { role: Pick<LookRole, 'color' | 'color_style' | 'color_secondary'>; size?: number }) {
  return (
    <View accessible={false} style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }]}>
      {roleColors(role).map((color, i) => (
        <View key={i} style={[styles.band, { backgroundColor: color }]} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  dot: { borderWidth: 1, borderColor: colors.borderNormal, flexDirection: 'row', overflow: 'hidden' },
  band: { flex: 1 }
})
