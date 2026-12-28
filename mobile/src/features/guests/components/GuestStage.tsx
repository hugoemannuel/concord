import { useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { CallControls } from '../../call/components/CallControls'
import { LiveStage } from '../../call/components/LiveStage'
import { ParticipantTile } from '../../call/components/ParticipantTile'
import { TalkButton } from '../../call/components/TalkButton'
import { UserAudioSheet } from '../../call/components/UserAudioSheet'
import { callGrid } from '../../call/lib/callGrid'
import type { CallUser } from '../../call/lib/callTypes'
import type { GuestPass } from '../api/guestInvites'
import { useStagePeople, useStageScreens, type StagePerson } from '../hooks/useStage'

/** O que a tela do visitante manda fazer na mídia da chamada (useGuestMedia traz a de verdade). */
export interface GuestMedia {
  onLeave: () => void
  onOpenSettings: () => void
  onToggleShare: () => void
  onWatch: (userId: string) => void
  onStopWatching: (userId: string) => void
  renderScreen: (userId: string) => ReactNode
  onToggleCamera: () => void
  onFlipCamera: () => void
  renderCamera: (userId: string) => ReactNode
}

interface GuestStageProps {
  pass: Pick<GuestPass, 'can_speak' | 'can_stream'>
  media: GuestMedia
}

interface TileProps {
  person: StagePerson
  media: GuestMedia
  watching: string[]
  height: number
  avatarSize: number
  onOpenAudio: (user: CallUser) => void
}

function StageTile({ person, media, watching, height, avatarSize, onOpenAudio }: TileProps) {
  const { user, me, live, camera } = person
  return (
    <ParticipantTile
      user={user}
      speaking={person.speaking}
      voice={person.voice}
      live={live}
      height={height}
      avatarSize={avatarSize}
      video={camera ? media.renderCamera(user.id) : undefined}
      onWatch={live && !me && !watching.includes(user.id) ? () => media.onWatch(user.id) : undefined}
      localMuted={person.localMuted}
      onOpenAudio={me ? undefined : () => onOpenAudio(user)}
    />
  )
}

/**
 * A call do visitante: quem está nela, a transmissão que ele assiste e os controles do que o convite deu (o servidor
 * é quem impede de verdade). Sem nada do servidor: moderação, música, sons e chat são de quem é membro. O volume
 * de cada pessoa abre ao tocar nela.
 */
export function GuestStage({ pass, media }: GuestStageProps) {
  const { width, height: windowHeight } = useWindowDimensions()
  const [gridHeight, setGridHeight] = useState(windowHeight * 0.5)
  const [audioFor, setAudioFor] = useState<CallUser | null>(null)
  const people = useStagePeople()
  const { sharing, watching, cameraOn } = useStageScreens()
  const grid = callGrid(width, gridHeight, people.length)
  const stream = pass.can_stream ? { onToggleCamera: media.onToggleCamera, onFlipCamera: media.onFlipCamera, onToggleShare: media.onToggleShare } : {}

  return (
    <View style={styles.fill}>
      <LiveStage people={people.map((p) => p.user)} onStop={media.onStopWatching} renderScreen={media.renderScreen} />
      <View style={styles.fill} onLayout={({ nativeEvent }) => setGridHeight(nativeEvent.layout.height)}>
        <FlatList
          key={grid.columns}
          data={people}
          numColumns={grid.columns}
          scrollEnabled={grid.scroll}
          keyExtractor={(p) => p.user.id}
          columnWrapperStyle={grid.columns > 1 ? styles.row : undefined}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => <StageTile person={item} media={media} watching={watching} height={grid.tileHeight} avatarSize={grid.avatar} onOpenAudio={setAudioFor} />}
        />
      </View>
      {pass.can_speak ? <TalkButton /> : null}
      <CallControls sharing={sharing} camera={cameraOn} listenOnly={!pass.can_speak} onLeave={media.onLeave} {...stream} />
      {audioFor ? <UserAudioSheet user={audioFor} onClose={() => setAudioFor(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grid: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  row: { gap: spacing.md }
})
