import { useState, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { CastigoCallLayer } from '../../castigo/components/CastigoCallLayer'
import { XpBar } from '../../levels/components/XpBar'
import { useMyXpPauseReason } from '../../levels/hooks/useMyXpPause'
import { MusicPanel } from '../../music/components/MusicPanel'
import { useSoundboardSheet } from '../../soundboard/hooks/useSoundboardSheet'
import { useCallRoster } from '../hooks/useCallRoster'
import { useOpenCallChat } from '../hooks/useOpenCallChat'
import { useCameraToggle } from '../hooks/useCameraToggle'
import type { CallUser } from '../lib/callTypes'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { CallControls } from './CallControls'
import { CallHeader } from './CallHeader'
import { CallNotice } from './CallNotice'
import { CallPeopleGrid } from './CallPeopleGrid'
import { CallSwipe, CallSwipeZone } from './CallSwipe'
import { JoinRequests } from './JoinRequests'
import { LiveStage } from './LiveStage'
import { TalkButton } from './TalkButton'
import { UserAudioSheet } from './UserAudioSheet'

interface CallScreenProps {
  /** Minimiza: volta para onde a pessoa estava, sem sair da chamada. */
  onBack: () => void
  /** Vai direto para a lista de canais e conversas, também sem sair da chamada. */
  onOpenList?: () => void
  onLeave: () => void
  onOpenSettings?: () => void
  /** Liga ou desliga a transmissão da minha tela. */
  onToggleShare?: () => void
  /** Assiste à transmissão de alguém, para de assistir e abre em tela cheia (transmissão ou câmera). */
  onWatch?: (userId: string) => void
  onStopWatching?: (userId: string) => void
  onFullscreen?: (kind: 'tela' | 'camera', userId: string) => void
  /** Desenha a transmissão (o componente do LiveKit); sem ele não dá para assistir. */
  renderScreen?: (userId: string) => ReactNode
  /** Liga ou desliga a minha câmera e troca entre a da frente e a de trás. */
  onToggleCamera?: () => void
  onFlipCamera?: () => void
  /** Desenha a câmera de alguém (o componente do LiveKit); sem ele, só a foto. */
  renderCamera?: (userId: string) => ReactNode
}

/** Tela cheia da chamada, no estilo do Discord no celular: tiles grandes de quem está nela, quem fala com anel verde e a barra redonda de controles. */
export function CallScreen({ onBack, onOpenList, onLeave, onOpenSettings, onToggleShare, onWatch, onStopWatching, onFullscreen, renderScreen, onToggleCamera, onFlipCamera, renderCamera }: CallScreenProps) {
  const people = useCallRoster()
  const serverId = useCallSessionStore((s) => s.serverId)
  const callId = useCallSessionStore((s) => s.callId)
  const xpPauseReason = useMyXpPauseReason()
  const sharing = useScreenShareStore((s) => s.sharing)
  const cameraOn = useCameraStore((s) => s.on)
  const [audioFor, setAudioFor] = useState<CallUser | null>(null)
  const soundboard = useSoundboardSheet()
  const cameraButton = useCameraToggle(onToggleCamera)
  const openChat = useOpenCallChat()

  return (
    <CallSwipe onMinimize={onBack} onOpenList={onOpenList} onOpenChat={openChat} style={styles.screen}>
      <CallSwipeZone name="topo">
        <CallHeader people={people.length} onBack={onBack} />
      </CallSwipeZone>
      <CallNotice onOpenSettings={onOpenSettings} />
      <JoinRequests />
      {serverId ? <CastigoCallLayer serverId={serverId} callId={callId} /> : null}
      <XpBar pauseReason={xpPauseReason} />
      {onStopWatching && renderScreen ? (
        <LiveStage people={people} onStop={onStopWatching} onFullscreen={onFullscreen && ((id) => onFullscreen('tela', id))} renderScreen={renderScreen} />
      ) : null}
      <CallPeopleGrid people={people} onWatch={onWatch && renderScreen ? onWatch : undefined} onOpenAudio={setAudioFor} onFullscreen={onFullscreen && ((id) => onFullscreen('camera', id))} renderCamera={renderCamera} />
      <TalkButton />
      <CallControls sharing={sharing} camera={cameraOn} onToggleCamera={cameraButton.toggle} onFlipCamera={onFlipCamera} onToggleShare={onToggleShare} onLeave={onLeave} onOpenSoundboard={soundboard.open} />
      {serverId ? <MusicPanel serverId={serverId} /> : null}
      {soundboard.sheet}
      {cameraButton.sheet}
      {audioFor ? <UserAudioSheet user={audioFor} serverId={serverId} callId={callId} onClose={() => setAudioFor(null)} /> : null}
    </CallSwipe>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgApp }
})
