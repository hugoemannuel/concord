import { useEffect } from 'react'
import { useCallStore } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import { useMusicStage } from '../hooks/useMusicStage'
import { useStageData } from '../hooks/useStageData'
import { hasFocusStripItems, stageMode, type StageMode } from '../lib/stagePeople'
import FocusedStage from './FocusedStage'
import MosaicStage from './MosaicStage'
import MusicStage from './MusicStage'
import StagePeopleStrip from './StagePeopleStrip'
import StageToolbar from './StageToolbar'
import VoiceGrid from './VoiceGrid'
import { useGuestRoster } from '../../guests/hooks/useGuestRoster'

/**
 * Palco da chamada: sem vídeo = grid de avatares; com telas
 * ou câmeras, mosaico redimensionável e reorganizável e, ao focar uma
 * tela, foco grande + faixa só das outras transmissões/câmeras e barra
 * de controles unificada na base inferior.
 * Compartilhado entre VoiceChannelView e DmCallView.
 */
function CallStage({
  gap = 'gap-6',
  speaking,
  serverId
}: {
  gap?: string
  /** servidor da call (habilita o vídeo do Maestro no palco) */
  serverId?: string
  /** ids dos usuários falando agora (useSpeaking) */
  speaking?: Set<string>
}): React.JSX.Element | null {
  const stage = useStageData()
  // Quem entrou por link de visitante (selo nos tiles e no painel de volumes).
  useGuestRoster()
  const music = useMusicStage(serverId)
  const focusedId = useCallStore((s) => s.focusedScreenUserId)
  const setFocused = useCallStore((s) => s.setFocusedScreenUser)
  const setStageVisible = useCallStore((s) => s.setStageVisible)
  const showNonVideo = useParticipantStripStore((s) => s.showNonVideo)

  // Montado = tela da call visível (canal conectado ou DM expandida); fora
  // dela a transmissão assistida vira miniatura (ScreenMiniPlayer).
  useEffect(() => {
    setStageVisible(true)
    return () => setStageVisible(false)
  }, [setStageVisible])

  const { meInfo, people, screens, cameras, nameOf } = stage
  const focused = screens.find((entry) => entry.userId === focusedId && entry.watching) ?? null
  const mode = stageMode({
    musicStage: !!music,
    hasScreens: screens.length > 0,
    hasCameras: cameras.length > 0,
    hasFocus: !!focused
  })
  const strip = (exceptId?: string): React.JSX.Element => (
    <StagePeopleStrip
      screens={screens}
      meInfo={meInfo}
      people={people}
      nameOf={nameOf}
      speaking={speaking}
      exceptId={exceptId}
    />
  )

  const toolbar =
    screens.length > 0 ? (
      <StageToolbar
        screens={screens}
        nameOf={nameOf}
        inFocus={mode === 'focus'}
        onExitFocus={() => setFocused(null)}
      />
    ) : null

  const watchedIds = screens.filter((s) => s.watching).map((s) => s.userId)
  const focusHasStrip = focused
    ? hasFocusStripItems({ screens, cameras, showNonVideo, exceptId: focused.userId })
    : false

  const views: Record<StageMode, () => React.JSX.Element | null> = {
    music: () =>
      music && serverId ? (
        <MusicStage
          serverId={serverId}
          item={music.item}
          startedAt={music.started_at}
          strip={strip()}
        />
      ) : null,
    voice: () => <VoiceGrid gap={gap} meInfo={meInfo} people={people} speaking={speaking} />,
    mosaic: () => (
      <MosaicStage
        screens={screens}
        cameras={cameras}
        meId={stage.meId}
        meInfo={meInfo}
        people={people}
        nameOf={nameOf}
        speaking={speaking}
        toolbar={toolbar}
      />
    ),
    focus: () =>
      focused && (
        <FocusedStage
          entry={focused}
          user={nameOf(focused.userId)}
          strip={focusHasStrip ? strip(focused.userId) : null}
          watchedIds={watchedIds}
        />
      )
  }
  const view = views[mode]()
  if (mode !== 'focus' || !toolbar) return view
  return (
    <div className="flex h-full w-full flex-col gap-3">
      <div className="flex min-h-0 flex-1">{view}</div>
      <div className="flex shrink-0 items-center justify-center">
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-subtle bg-secondary p-1 shadow-sm">
          {toolbar}
        </div>
      </div>
    </div>
  )
}

export default CallStage
