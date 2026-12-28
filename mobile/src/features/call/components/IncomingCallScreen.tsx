import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { StyledName } from '../../profile/components/name/StyledName'
import { useIncomingCaller } from '../hooks/useIncomingCaller'

interface IncomingCallScreenProps {
  onAccept: () => void
  onDecline: () => void
}

/** Chamada tocando: a pessoa (ou o grupo e quem ligou) e os botões de atender e recusar. */
export function IncomingCallScreen({ onAccept, onDecline }: IncomingCallScreenProps) {
  const caller = useIncomingCaller()
  if (!caller) return null
  const { name, nameLook, picture, decorationUrl, hint } = caller
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.who}>
        <Avatar name={name} uri={picture} size={112} animated decorationUrl={decorationUrl} />
        <StyledName name={name} {...nameLook} numberOfLines={2} style={styles.name} />
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Recusar" variant="danger" onPress={onDecline} />
        </View>
        <View style={styles.action}>
          <Button title="Atender" onPress={onAccept} />
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgApp, justifyContent: 'space-between', padding: spacing.xl },
  who: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  name: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700', textAlign: 'center' },
  hint: { color: colors.textMuted, fontSize: fontSize.md },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 }
})
