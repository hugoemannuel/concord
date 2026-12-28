import { useState, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors } from '../../../shared/theme/tokens'
import { CastigoCallLayer } from '../../castigo/components/CastigoCallLayer'
import { XpBar } from '../../levels/components/XpBar'
import { useMyXpPauseReason } from '../../levels/hooks/useMyXpPause'
import { MusicPanel } from '../../music/components/MusicPanel'
import { useSoundboardSheet } from '../../soundboard/hooks/useSoundboardSheet'
import { useCallRoster } from '../hooks/useCallRoster'
import type { CallUser } from '../lib/callTypes'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { CallControls } from './CallControls'
import { CallHeader } from './CallHeader'
import { CallNotice } from './CallNotice'
import { CallPeopleGrid } from './CallPeopleGrid'
import { JoinRequests } from './JoinRequests'
import { ScreenViewer } from './ScreenViewer'
import { UserAudioSheet } from './UserAudioSheet'

interface CallScreenProps {
  onBack: () => void
  onLeave: () => void
  onOpenSettings?: () => void
  /** Liga ou desliga a transmissão da minha tela. */
  onToggleShare?: () => void
  /** Assiste à transmissão de alguém (null para de assistir). */
  onWatch?: (userId: string | null) => void
  /** Desenha a transmissão (o componente do LiveKit); sem ele não dá para assistir. */
  renderScreen?: (userId: string) => ReactNode
  /** Liga ou desliga a minha câmera e troca entre a da frente e a de trás. */
  onToggleCamera?: () => void
  onFlipCamera?: () => void
  /** Desenha a câmera de alguém (o componente do LiveKit); sem ele, só a foto. */
  renderCamera?: (userId: string) => ReactNode
}

/** Tela cheia da chamada, no estilo do Discord no celular: tiles grandes de quem está nela, quem fala com anel verde e a barra redonda de controles. */
export function CallScreen({ onBack, onLeave, onOpenSettings, onToggleShare, onWatch, renderScreen, onToggleCamera, onFlipCamera, renderCamera }: CallScreenProps) {
  const people = useCallRoster()
  const serverId = useCallSessionStore((s) => s.serverId)
  const callId = useCallSessionStore((s) => s.callId)
  const xpPauseReason = useMyXpPauseReason()
  const sharing = useScreenShareStore((s) => s.sharing)
  const watching = useScreenShareStore((s) => s.watching[0] ?? null)
  const cameraOn = useCameraStore((s) => s.on)
  const [audioFor, setAudioFor] = useState<CallUser | null>(null)
  const soundboard = useSoundboardSheet()

  return (
    <SafeAreaView style={styles.screen}>
      <CallHeader people={people.length} onBack={onBack} />
      <CallNotice onOpenSettings={onOpenSettings} />
      <JoinRequests />
      {serverId ? <CastigoCallLayer serverId={serverId} callId={callId} /> : null}
      <XpBar pauseReason={xpPauseReason} />
      {watching && renderScreen ? (
        <ScreenViewer name={people.find((p) => p.id === watching)?.display_name ?? 'transmissão'} userId={watching} onStop={() => onWatch?.(null)} renderScreen={renderScreen} />
      ) : null}
      <CallPeopleGrid people={people} onWatch={onWatch && renderScreen ? onWatch : undefined} onOpenAudio={setAudioFor} renderCamera={renderCamera} />
      <CallControls sharing={sharing} camera={cameraOn} onToggleCamera={onToggleCamera} onFlipCamera={onFlipCamera} onToggleShare={onToggleShare} onLeave={onLeave} onOpenSoundboard={soundboard.open} />
      {serverId ? <MusicPanel serverId={serverId} /> : null}
      {soundboard.sheet}
      {audioFor ? <UserAudioSheet user={audioFor} serverId={serverId} callId={callId} onClose={() => setAudioFor(null)} /> : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgApp }
})
