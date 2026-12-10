import { useRef, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { MembersIcon, MonitorIcon } from '../../../shared/ui/icons'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { liveCounts } from '../lib/liveShelf'
import type { ScreenEntry } from '../lib/screenWatch'
import type { CallUserInfo } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import LivesPanel from './LivesPanel'

/**
 * Barra do palco quando há live: o painel "Lives na call" (quais lives ficam na
 * minha tela) e mostrar ou não quem está sem vídeo. No mosaico, fica na mesma
 * linha dos formatos (Grade, Lado a lado...).
 */
function StageToolbar({
  screens,
  nameOf
}: {
  screens: ScreenEntry[]
  nameOf: (userId: string) => CallUserInfo
}): React.JSX.Element {
  const showNonVideo = useParticipantStripStore((s) => s.showNonVideo)
  const toggleNonVideo = useParticipantStripStore((s) => s.toggleNonVideo)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(
    (target) => ref.current?.contains(target) ?? false,
    () => setOpen(false),
    { enabled: open }
  )
  const counts = liveCounts(screens)

  return (
    <div ref={ref} className="relative flex shrink-0 items-center gap-2">
      {counts.total > 0 && (
        <Button
          size="sm"
          variant="ghost"
          icon={MonitorIcon}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {`Lives ${counts.watched}/${counts.total}`}
        </Button>
      )}
      <Button
        size="sm"
        variant={showNonVideo ? 'secondary' : 'ghost'}
        icon={MembersIcon}
        aria-pressed={showNonVideo}
        aria-label="Mostrar participantes sem vídeo"
        title="Mostrar participantes sem vídeo"
        onClick={toggleNonVideo}
      >
        <span className="hidden sm:inline">Sem vídeo</span>
      </Button>
      {open && (
        <LivesPanel
          lives={screens.filter((s) => !s.local)}
          nameOf={nameOf}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

export default StageToolbar
