import { Image, StyleSheet, Text, View } from 'react-native'
import { mediaSrc } from '../../../../shared/lib/mediaUrl'
import type { LookRole } from '../../lib/roleLook'

/** O ícone do cargo ao lado do nome da pessoa: a imagem ou o emoji. O leitor de tela lê o nome do cargo. */
export function RoleIcon({ role, size = 16 }: { role: LookRole | undefined; size?: number }) {
  const uri = mediaSrc(role?.icon_url)
  if (!role || (!uri && !role.icon_emoji)) return null
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Cargo: ${role.name ?? ''}`} style={styles.box}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 3 }} /> : <Text style={{ fontSize: size - 2, lineHeight: size + 2 }}>{role.icon_emoji}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } })
