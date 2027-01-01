import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { useAuthStore } from '../../auth/store/authStore'
import { ArrivalBadge, useRecentArrival } from '../../call/components/ArrivalBadge'
import { LiveTag } from '../../call/components/LiveTag'
import { UserAudioSheet } from '../../call/components/UserAudioSheet'
import type { VoiceRosterMember } from '../../call/lib/voiceRoster'
import { useSpeakingStore } from '../../call/store/speakingStore'
import { GuestBadge } from '../../guests/components/GuestBadge'
import { GUEST_COPY } from '../../guests/lib/guestCopy'
import { useServerNameStyle } from '../../memberProfiles/hooks/useServerNameStyle'
import { StyledName } from '../../profile/components/name/StyledName'
import { useOpenProfile } from '../../profile/hooks/useOpenProfile'

/** O ícone que mostra o estado da voz: ensurdecido pesa mais que silenciado; o do servidor fica em vermelho. */
function voiceIcon(member: VoiceRosterMember): { name: keyof typeof Ionicons.glyphMap; label: string; color: string } | null {
  const v = member.voice
  if (v.serverDeafened || v.deafened) return { name: 'headset', label: 'ensurdecido', color: v.serverDeafened ? colors.textDanger : colors.interactiveMuted }
  if (v.serverMuted || v.muted) return { name: 'mic-off', label: 'silenciado', color: v.serverMuted ? colors.textDanger : colors.interactiveMuted }
  return null
}

/**
 * Uma pessoa embaixo do canal de voz: foto (o GIF fica parado na lista), nome, microfone/fone e o anel de quem fala
 * (só sabemos no canal em que estou). Tocar abre o volume e a moderação dela; em mim, o meu perfil.
 */
export function VoiceMemberRow({ member, channelId, serverId }: { member: VoiceRosterMember; channelId: string; serverId: string }) {
  const [open, setOpen] = useState(false)
  const openProfile = useOpenProfile(serverId)
  const isMe = useAuthStore((s) => s.user?.id === member.id)
  const speaking = useSpeakingStore((s) => s.speaking.includes(member.id))
  const arrived = useRecentArrival(channelId, member.id)
  const nameLook = useServerNameStyle(serverId, member)
  const icon = voiceIcon(member)
  // A linha é lida de uma vez: os selos e o ícone entram no rótulo.
  const label = [member.display_name, member.guest && GUEST_COPY.badge, arrived && 'chegou', speaking && 'falando', icon?.label, member.live && 'ao vivo'].filter(Boolean).join(', ')
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => (isMe ? openProfile(member.id) : setOpen(true))}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={[styles.ring, speaking && styles.speaking]}>
          <Avatar name={member.display_name} uri={member.avatar_url} size={24} decorationUrl={member.avatar_decoration_url} />
        </View>
        <StyledName name={member.display_name} {...nameLook} style={[styles.name, speaking && styles.nameSpeaking]} />
        {member.guest ? <GuestBadge /> : null}
        <View style={styles.badges}>
          <ArrivalBadge channelId={channelId} userId={member.id} />
          {member.live ? <LiveTag /> : null}
          {icon ? <Ionicons name={icon.name} size={14} color={icon.color} /> : null}
        </View>
      </Pressable>
      {open ? <UserAudioSheet user={member} serverId={serverId} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: MIN_TOUCH, marginLeft: spacing.xxl, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  ring: { borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent' },
  speaking: { borderColor: colors.green },
  name: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  nameSpeaking: { color: colors.textStrong },
  badges: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginLeft: 'auto' }
})
