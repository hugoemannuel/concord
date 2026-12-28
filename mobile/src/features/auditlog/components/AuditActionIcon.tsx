import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { actionInfo, type ActionTone } from '../lib/auditActions'

type Icon = keyof typeof Ionicons.glyphMap

// Os mesmos ícones do desktop (AuditActionIcon.tsx), na versão Ionicons.
const BY_ACTION: Record<string, Icon> = {
  'channel.overwrite.update': 'lock-closed-outline',
  'channel.overwrite.delete': 'lock-closed-outline',
  'channel.sync': 'refresh',
  'member.role.add': 'person-outline',
  'member.role.remove': 'person-outline',
  'member.join': 'person-add-outline',
  'member.leave': 'arrow-back',
  'member.kick': 'ban-outline',
  'member.ban': 'ban-outline',
  'member.unban': 'arrow-undo-outline',
  'member.nickname': 'pencil-outline',
  'join_request.approve': 'person-add-outline',
  'join_request.decline': 'ban-outline',
  'voice.mute': 'mic-off-outline',
  'voice.deafen': 'headset-outline',
  'voice.move': 'volume-medium-outline',
  'voice.disconnect': 'call-outline',
  'voice.castigo': 'time-outline',
  'voice.castigo.lift': 'time-outline',
  'message.delete': 'trash-outline',
  'message.purge': 'trash-outline',
  'guest.remove': 'ban-outline'
}
const BY_DOMAIN: Record<string, Icon> = {
  server: 'settings-outline',
  boasvindas: 'happy-outline',
  bot: 'musical-note-outline',
  invite: 'mail-outline',
  guest_invite: 'mail-outline',
  channel: 'pricetag-outline',
  category: 'pricetag-outline',
  role: 'options-outline',
  message: 'pin-outline',
  emoji: 'happy-outline',
  sticker: 'image-outline',
  sound: 'musical-notes-outline',
  event: 'calendar-outline',
  webhook: 'link-outline',
  report: 'flag-outline'
}
const TONE: Record<ActionTone, { bg: string; fg: string }> = {
  create: { bg: 'rgba(94,180,121,0.15)', fg: colors.textPositive },
  update: { bg: 'rgba(252,181,41,0.15)', fg: colors.textWarning },
  delete: { bg: 'rgba(255,160,155,0.15)', fg: colors.textDanger }
}

/** O ícone da ação num círculo da cor do tom (criar, mudar, apagar). */
export function AuditActionIcon({ action }: { action: string }) {
  const icon = BY_ACTION[action] ?? BY_DOMAIN[action.split('.')[0] ?? ''] ?? 'settings-outline'
  const tone = TONE[actionInfo(action).tone]
  return (
    <View style={[styles.circle, { backgroundColor: tone.bg }]}>
      <Ionicons name={icon} size={18} color={tone.fg} />
    </View>
  )
}

const styles = StyleSheet.create({ circle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' } })
