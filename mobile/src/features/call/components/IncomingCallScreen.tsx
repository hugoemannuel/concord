import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { StyledName } from '../../profile/components/name/StyledName'
import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

interface IncomingCallScreenProps {
  onAccept: () => void
  onDecline: () => void
}

/** Chamada tocando: a pessoa (ou o grupo e quem ligou) e os botões de atender e recusar. */
export function IncomingCallScreen({ onAccept, onDecline }: IncomingCallScreenProps) {
  const call = useIncomingCallStore((s) => s.call)
  const nickname = useFriendNickname(call?.initiator.id)
  if (!call) return null
  const { initiator, group } = call
  const caller = nickname || initiator.display_name
  const name = group?.name ?? caller
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.who}>
        <Avatar name={name} uri={group ? group.iconUrl : initiator.avatar_url} size={112} animated decorationUrl={group ? undefined : initiator.avatar_decoration_url} />
        <StyledName name={name} userId={group ? undefined : initiator.id} nameStyle={group || nickname ? null : initiator.name_style} numberOfLines={2} style={styles.name} />
        <Text style={styles.hint}>{group ? `${caller} está ligando para o grupo` : 'Está te ligando'}</Text>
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
