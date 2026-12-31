import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { useGuestTag } from '../../guests/hooks/useGuestTag'
import { PalpiteChip } from '../../palpites/components/PalpiteChip'
import { SoundPlayBadge } from '../../soundboard/components/SoundPlayBadge'
import { useServerNameStyle } from '../../memberProfiles/hooks/useServerNameStyle'
import { useCallNameInk, useCallServerId } from '../hooks/useCallNameInk'
import { useMyVoice } from '../hooks/useMyVoice'
import type { CallUser } from '../lib/callTypes'
import { useCameraStore } from '../store/cameraStore'
import { useParticipantsStore, voiceOf } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useSpeakingStore } from '../store/speakingStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { CallArrivalBadge } from './ArrivalBadge'
import { LevelGlow } from './LevelGlow'
import { ParticipantTile } from './ParticipantTile'
import { TileQuality } from './TileQuality'

interface CallTileProps {
  user: CallUser
  isMe: boolean
  height: number
  avatarSize: number
  /** Assiste à transmissão dessa pessoa; sem ele (não dá para assistir) fica só o "Ao vivo". */
  onWatch?: (userId: string) => void
  onOpenAudio: (user: CallUser) => void
  onFullscreen?: (userId: string) => void
  renderCamera?: (userId: string) => ReactNode
}

/** Uma pessoa na grade, já com o que as stores da chamada dizem dela: fala, mudo, ao vivo, câmera e conexão. */
export function CallTile({ user, isMe, height, avatarSize, onWatch, onOpenAudio, onFullscreen, renderCamera }: CallTileProps) {
  const { id, display_name } = user
  const guestTag = useGuestTag()
  const myVoice = useMyVoice()
  const nameInk = useCallNameInk(id)
  const nameLook = useServerNameStyle(useCallServerId(), user)
  const voice = useParticipantsStore((s) => voiceOf(s.voice, id))
  const speaking = useSpeakingStore((s) => s.speaking.includes(id))
  const live = useScreenShareStore((s) => s.sharers.includes(id))
  const watching = useScreenShareStore((s) => s.watching.includes(id))
  const camera = useCameraStore((s) => s.cameras.includes(id))
  const localMuted = useUserAudioStore((s) => s.settings[id]?.muted ?? false)
  return (
    <ParticipantTile
      user={guestTag(user)}
      nameLook={nameLook}
      nameInk={nameInk}
      speaking={speaking}
      voice={isMe ? myVoice : voice}
      live={live}
      height={height}
      avatarSize={avatarSize}
      video={camera ? renderCamera?.(id) : undefined}
      onWatch={onWatch && !isMe && !watching ? () => onWatch(id) : undefined}
      localMuted={localMuted}
      onFullscreen={camera && renderCamera && onFullscreen ? () => onFullscreen(id) : undefined}
      onOpenAudio={isMe ? undefined : () => onOpenAudio(user)}
      badge={
        <>
          <SoundPlayBadge userId={id} />
          <PalpiteChip userId={id} />
          <View style={styles.arrival}>
            <CallArrivalBadge userId={id} />
          </View>
          <LevelGlow userId={id} />
          <TileQuality userId={id} name={isMe ? null : display_name} />
        </>
      }
    />
  )
}

const styles = StyleSheet.create({ arrival: { position: 'absolute', left: spacing.sm, bottom: spacing.sm + 32 } })
