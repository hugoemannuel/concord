import { useEffect, type ReactNode } from 'react'
import type { ScreenEntry } from '../lib/screenWatch'
import type { CallUserInfo } from '../store/callStore'
import { useCallStore } from '../store/callStore'
import { useAnnotationStore } from '../store/annotationStore'
import { useScreenTileProps } from '../hooks/useScreenTileProps'
import { dispatchFocusedStageKey } from '../lib/focusedStageKeys'
import { participantStripState } from '../lib/participantStrip'
import { watchedExtras } from '../lib/stagePeople'
import { useParticipantStripStore } from '../store/participantStripStore'
import { LiveSizeBox, LiveSizeFrame } from './LiveSizeBox'
import ParticipantStrip from './ParticipantStrip'
import ParticipantTile from './ParticipantTile'
import PalpitePanel from '../../palpites/components/PalpitePanel'

/**
 * Foco grande (estilo Discord): a transmissão em destaque ocupa o palco (ou o
 * tamanho que a pessoa escolheu, LiveSizeBox) com
 * faixa superior/inferior integradas no próprio tile e, embaixo, apenas as
 * outras lives/câmeras (ou participantes, se "Sem vídeo" estiver ligado).
 */
function FocusedStage({
  entry,
  user,
  strip,
  watchedIds = []
}: {
  entry: ScreenEntry
  user: CallUserInfo
  strip: ReactNode
  watchedIds?: string[]
}): React.JSX.Element {
  const tile = useScreenTileProps(user)
  const setFocused = useCallStore((s) => s.setFocusedScreenUser)
  const stopWatchingScreen = useCallStore((s) => s.stopWatchingScreen)
  const hiddenPref = useParticipantStripStore((s) => s.hidden)
  const toggleStrip = useParticipantStripStore((s) => s.toggle)
  const drawing = useAnnotationStore((s) => Boolean(s.drawingActive[entry.userId]))
  const { visible } = participantStripState(true, hiddenPref)
  const extras = watchedExtras(entry, stopWatchingScreen)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void =>
      dispatchFocusedStageKey(e, { watchedIds, focusedId: entry.userId, drawing, setFocused })
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [entry.userId, watchedIds, drawing, setFocused])

  return (
    <div className="flex h-full w-full flex-col gap-3">
      <div className="flex min-h-0 flex-1 gap-4">
        <LiveSizeBox>
          <LiveSizeFrame>
            <ParticipantTile
              user={user}
              videoStream={entry.stream}
              isScreen
              size="fill"
              {...tile}
              onExitFocus={() => setFocused(null)}
              onClose={extras.onClose}
              streamAudioUserId={extras.streamAudioUserId}
              fullscreenable={extras.fullscreenable}
              zoom={entry.local ? 'off' : 'always'}
            />
          </LiveSizeFrame>
        </LiveSizeBox>
        <PalpitePanel sharer={user} />
      </div>
      {strip !== null && strip !== undefined && (
        <ParticipantStrip hidden={!visible} onToggle={toggleStrip}>
          {strip}
        </ParticipantStrip>
      )}
    </div>
  )
}

export default FocusedStage
