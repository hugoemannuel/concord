import type { CallPerson } from '../lib/callParticipants'
import type { ScreenEntry } from '../lib/screenWatch'
import { stripPeople } from '../lib/stagePeople'
import { useCallStore } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import type { CallUserInfo } from '../store/callStore'
import { MeTile, PersonTile, ScreenTile } from './StageTiles'
import UnwatchedLiveChip from './UnwatchedLiveChip'

/**
 * Faixa de pessoas embaixo de uma transmissão ou vídeo em destaque: as outras
 * telas, eu e quem não está transmitindo (sem vídeo, só se "Sem vídeo" estiver
 * ligado). `exceptId` é quem já está em cima.
 */
function StagePeopleStrip({
  screens,
  meInfo,
  people,
  nameOf,
  speaking,
  exceptId
}: {
  screens: ScreenEntry[]
  meInfo: CallUserInfo
  people: CallPerson[]
  nameOf: (userId: string) => CallUserInfo
  speaking?: Set<string>
  exceptId?: string
}): React.JSX.Element {
  const availableScreens = useCallStore((s) => s.availableScreens)
  const localCameraStream = useCallStore((s) => s.localCameraStream)
  const videoStreams = useCallStore((s) => s.videoStreams)
  // "Sem vídeo" desligado: só as lives e quem está com câmera.
  const showNonVideo = useParticipantStripStore((s) => s.showNonVideo)
  const others = stripPeople(people, availableScreens, exceptId).filter(
    (p) => showNonVideo || videoStreams[p.id]
  )

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-3">
      {screens
        .filter((entry) => entry.userId !== exceptId)
        .map((entry) =>
          entry.watching ? (
            <ScreenTile key={entry.userId} entry={entry} user={nameOf(entry.userId)} size="md" />
          ) : (
            <UnwatchedLiveChip key={entry.userId} entry={entry} user={nameOf(entry.userId)} />
          )
        )}
      {(showNonVideo || localCameraStream) && (
        <MeTile info={meInfo} speaking={speaking} size="md" video={localCameraStream} />
      )}
      {others.map((p) => (
        <PersonTile
          key={p.id}
          user={p}
          speaking={speaking}
          size="md"
          video={videoStreams[p.id] ?? null}
        />
      ))}
    </div>
  )
}

export default StagePeopleStrip
