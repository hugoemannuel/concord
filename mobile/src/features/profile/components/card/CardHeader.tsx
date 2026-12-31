import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import type { PresenceStatus } from '../../../friends/lib/presenceStatus'
import { LevelBadge } from '../../../levels/components/LevelBadge'
import { replayLevelUp } from '../../../levels/lib/replayLevelUp'
import type { CardLook } from '../../lib/cardLook'
import type { ProfileData } from '../../lib/profileTypes'
import { CardAvatar } from './CardAvatar'
import { CardNote } from './CardNote'

interface CardHeaderProps {
  profile: ProfileData
  look: CardLook
  name: string
  status?: PresenceStatus
  onEditNote?: () => void
}

/** Por cima do banner: a foto, a nota e o nível (bot não ganha XP). */
export function CardHeader({ profile, look, name, status, onEditNote }: CardHeaderProps) {
  return (
    <View style={styles.avatar}>
      <View style={styles.avatarLeft}>
        <CardAvatar name={name} uri={profile.avatar_url} status={status} cutout={look.backgroundColor} decorationUrl={profile.avatar_decoration_url} />
        <CardNote note={profile.status_text} music={profile.note_music} ink={look.ink} onPress={onEditNote} />
      </View>
      <View style={styles.level}>{profile.is_bot ? null : <LevelBadge userId={profile.id} size="md" onPress={() => replayLevelUp(profile.id, name)} />}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  avatarLeft: { flexDirection: 'row', alignItems: 'flex-start', flexShrink: 1 },
  avatar: { marginTop: -44, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  level: { marginTop: 56 }
})
