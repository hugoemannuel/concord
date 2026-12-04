import { StyleSheet, View } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import { roleColorCss } from '../../lib/permissions'

/** A bolinha da cor do cargo (sem cor: só o contorno). */
export function RoleDot({ color, size = 12 }: { color: number | null | undefined; size?: number }) {
  return <View accessible={false} style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: roleColorCss(color) ?? 'transparent' }]} />
}

const styles = StyleSheet.create({ dot: { borderWidth: 1, borderColor: colors.borderNormal } })
