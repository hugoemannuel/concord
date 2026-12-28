import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { GuestInviteEntry } from '../../guests/components/GuestInviteEntry'
import { useMusicStore } from '../../music/store/musicStore'
import { useCallName, useCallStatus } from '../hooks/useCallStatus'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { CallChatButton } from './CallChatButton'
import { CallClock } from './CallClock'
import { CallInviteButton } from './CallInviteButton'
import { CallOptionsButton } from './CallOptionsButton'
import { GroupRingButton } from './GroupRingButton'

/** Topo da tela da chamada: minimizar, o nome e há quanto tempo, e os atalhos da chamada. */
export function CallHeader({ people, onBack }: { people: number; onBack: () => void }) {
  const name = useCallName()
  const status = useCallStatus(people)
  const serverId = useCallSessionStore((s) => s.serverId)
  const locked = useCallLockAccessStore((s) => s.locked)
  const hasMusic = useMusicStore((s) => s.state !== null)
  const openMusic = useMusicStore((s) => s.openPanel)
  return (
    <View style={styles.header}>
      <IconButton icon="chevron-down" label="Minimizar chamada" onPress={onBack} />
      <View style={styles.titles}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.statusRow}>
          <Text style={styles.status}>{status}</Text>
          <CallClock />
          {locked ? <Ionicons name="lock-closed" size={14} color={colors.textMuted} accessibilityLabel="Sala trancada" /> : null}
        </View>
      </View>
      <CallChatButton />
      <CallInviteButton />
      <GuestInviteEntry />
      <GroupRingButton />
      {hasMusic && serverId ? <IconButton icon="musical-notes" label="Tocando agora" onPress={openMusic} /> : null}
      <CallOptionsButton />
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm },
  titles: { flex: 1, paddingHorizontal: spacing.xs },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.sm },
  status: { color: colors.textMuted, fontSize: fontSize.sm }
})
