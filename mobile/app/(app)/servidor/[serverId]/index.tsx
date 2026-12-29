import { useLocalSearchParams } from 'expo-router'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useServerLink } from '../../../../src/features/links/hooks/useServerLink'
import { colors } from '../../../../src/shared/theme/tokens'

// Link de um servidor, canal ou tópico (ver features/links/lib/screenLink): só passa por aqui.
export default function ServerLinkRoute() {
  const { serverId, canal, topico } = useLocalSearchParams<{ serverId: string; canal?: string; topico?: string }>()
  useServerLink(serverId, canal, topico)
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel="Carregando" color={colors.brand} />
    </View>
  )
}

const styles = StyleSheet.create({ screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgPrimary } })
