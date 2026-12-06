import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { useAuthStore } from '../../auth/store/authStore'
import { CastigoActions } from '../../castigo/components/CastigoActions'
import { VoiceModerationSection } from '../../call/components/VoiceModerationSection'
import { useVoiceModerationOf, useVoiceSpot } from '../../call/hooks/useVoiceModeration'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import type { ModerationTarget, NicknameTarget } from '../../servers/components/moderation/moderationTarget'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { memberRowAccess, nicknameNames } from '../../servers/lib/memberSettings'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import type { ProfileData } from '../lib/profileTypes'

/** A folha de moderação que o item abre no lugar do menu. */
export type ServerPanel = { kind: 'kick' | 'ban'; target: ModerationTarget } | { kind: 'nickname'; target: NicknameTarget }

interface PersonServerSectionProps {
  serverId: string
  profile: ProfileData
  onAsk: (panel: ServerPanel) => void
  onDone: () => void
}

/** A parte do servidor no "Mais": apelido, castigo, expulsar, banir e a voz (cada item só para quem pode). */
export function PersonServerSection({ serverId, profile, onAsk, onDone }: PersonServerSectionProps) {
  const access = useServerSettingsAccess(serverId)
  const meId = useAuthStore((s) => s.user?.id)
  const member = useServerMembersStore((s) => s.byServer[serverId]?.find((m) => m.user_id === profile.id))
  const spot = useVoiceSpot(serverId, profile.id)
  const voice = useVoiceModerationOf(serverId, profile.id, spot)
  const sharedCallId = useCallSessionStore((s) => (s.callId && spot?.callId === s.callId ? s.callId : null))
  if (!member) return null
  const name = serverDisplayName(member, member)
  const target = { serverId, userId: profile.id, name }
  const rows = memberRowAccess(access, profile.id)
  const hasItems = rows.nickname || rows.kick || rows.ban
  return (
    <View style={styles.section}>
      {hasItems ? (
        <MenuList label={`Moderação de ${name}`}>
          {rows.nickname ? (
            <MenuItem icon="pencil-outline" label="Alterar apelido" onPress={() => onAsk({ kind: 'nickname', target: { ...target, ...nicknameNames(member, name), self: profile.id === meId } })} />
          ) : null}
          {rows.kick ? <MenuItem icon="exit-outline" label={`Expulsar ${name}`} tone="danger" onPress={() => onAsk({ kind: 'kick', target })} /> : null}
          {rows.ban ? <MenuItem icon="hammer-outline" label={`Banir ${name}`} tone="danger" onPress={() => onAsk({ kind: 'ban', target })} /> : null}
        </MenuList>
      ) : null}
      <CastigoActions serverId={serverId} callId={sharedCallId} userId={profile.id} name={name} />
      {voice.spot ? <VoiceModerationSection spot={voice.spot} userId={profile.id} name={name} powers={voice.powers} targets={voice.targets} onDone={onDone} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({ section: { gap: spacing.lg } })
