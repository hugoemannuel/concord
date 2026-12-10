import type { ReactNode } from 'react'
import type { CallPerson } from '../lib/callParticipants'
import type { ScreenEntry } from '../lib/screenWatch'
import { splitStageScreens } from '../lib/liveShelf'
import { mosaicRest, type CameraEntry } from '../lib/stagePeople'
import type { CallUserInfo } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import ParticipantStrip from './ParticipantStrip'
import { MeTile, PersonTile, ScreenTile } from './StageTiles'
import LiveGrid from './LiveGrid'

/**
 * Sem foco selecionado: grade com as telas que assisto e as câmeras, todas em
 * quadros 16:9 do mesmo tamanho. Embaixo, sempre à vista, as lives que não
 * assisto em cartão pequeno e, numa faixa que dá para ocultar (mesma
 * preferência do modo foco), quem não tem vídeo (se "Sem vídeo" estiver ligado).
 */
function MosaicStage({
  screens,
  cameras,
  meId,
  meInfo,
  people,
  nameOf,
  speaking
}: {
  screens: ScreenEntry[]
  cameras: CameraEntry[]
  meId: string
  meInfo: CallUserInfo
  people: CallPerson[]
  nameOf: (userId: string) => CallUserInfo
  speaking?: Set<string>
}): React.JSX.Element {
  const { stage, shelf } = splitStageScreens(screens, cameras.length > 0)
  const tiles: { key: string; node: ReactNode }[] = [
    ...stage.map((entry) => ({
      key: `screen:${entry.userId}`,
      node: <ScreenTile entry={entry} user={nameOf(entry.userId)} size="cell" />
    })),
    ...cameras.map(({ userId, stream }) => ({
      key: `camera:${userId}`,
      node:
        userId === meId ? (
          <MeTile info={meInfo} speaking={speaking} size="cell" video={stream} />
        ) : (
          <PersonTile user={nameOf(userId)} speaking={speaking} size="cell" video={stream} />
        )
    }))
  ]
  const showNonVideo = useParticipantStripStore((s) => s.showNonVideo)
  const rest = mosaicRest(screens, cameras, meId, showNonVideo ? people : [])
  const showMe = showNonVideo && rest.showMe
  // Mesma preferência do modo foco: ocultou lá, fica oculto aqui também.
  const stripHidden = useParticipantStripStore((s) => s.hidden)
  const toggleStrip = useParticipantStripStore((s) => s.toggle)

  return (
    <div className="flex h-full w-full flex-col gap-4">
      <LiveGrid tiles={tiles} />
      {shelf.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-3">
          {shelf.map((entry) => (
            <ScreenTile key={entry.userId} entry={entry} user={nameOf(entry.userId)} size="md" />
          ))}
        </div>
      )}
      {(showMe || rest.others.length > 0) && (
        <ParticipantStrip hidden={stripHidden} onToggle={toggleStrip}>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {showMe && <MeTile info={meInfo} speaking={speaking} size="md" />}
            {rest.others.map((p) => (
              <PersonTile key={p.id} user={p} speaking={speaking} size="md" />
            ))}
          </div>
        </ParticipantStrip>
      )}
    </div>
  )
}

export default MosaicStage
