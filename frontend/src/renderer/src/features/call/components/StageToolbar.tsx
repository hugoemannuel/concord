import { useRef, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { LayoutGridIcon, MembersIcon, MonitorIcon } from '../../../shared/ui/icons'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { liveCounts } from '../lib/liveShelf'
import type { ScreenEntry } from '../lib/screenWatch'
import type { CallUserInfo } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import LivesPanel from './LivesPanel'

/**
 * Barra do palco quando há live: na base inferior junto dos formatos do mosaico
 * (ou com "Voltar para a grade" quando em modo foco), painel "Lives N/M" e
 * toggle "Sem vídeo".
 */
function StageToolbar({
  screens,
  nameOf,
  inFocus = false,
  onExitFocus
}: {
  screens: ScreenEntry[]
  nameOf: (userId: string) => CallUserInfo
  inFocus?: boolean
  onExitFocus?: () => void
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
    <div ref={ref} className="relative flex shrink-0 flex-wrap items-center justify-center gap-1.5">
      {inFocus && onExitFocus && (
        <Button
          size="sm"
          variant="secondary"
          icon={LayoutGridIcon}
          aria-label="Voltar para a grade"
          title="Voltar para a grade"
          onClick={onExitFocus}
        >
          <span className="hidden sm:inline">Voltar para a grade</span>
        </Button>
      )}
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
