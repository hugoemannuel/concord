import { usePathname, useRouter } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { StyledName } from '../../profile/components/name/StyledName'
import { useIncomingCaller } from '../hooks/useIncomingCaller'
import { callController } from '../lib/callRuntime'

/** A chamada segue tocando depois de a pessoa voltar da tela de atender: faixa no topo para atender ou recusar. */
export function IncomingCallBanner() {
  const router = useRouter()
  const answering = usePathname() === '/chamada-recebida'
  const caller = useIncomingCaller()
  if (!caller || answering) return null
  const accept = (): void => {
    router.navigate('/chamada')
    void callController.acceptIncoming()
  }
  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <View style={styles.who}>
        <Avatar name={caller.name} uri={caller.picture} size={40} />
        <View style={styles.texts}>
          <StyledName name={caller.name} {...caller.nameLook} style={styles.name} />
          <Text style={styles.hint} numberOfLines={2}>
            {caller.hint}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Recusar" variant="danger" onPress={() => callController.declineIncoming()} />
        </View>
        <View style={styles.action}>
          <Button title="Atender" onPress={accept} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: { gap: spacing.sm, margin: spacing.sm, padding: spacing.md, backgroundColor: colors.bgSurface, borderRadius: radius.lg },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 }
})
