import { useRef, useState, type ComponentType } from 'react'
import Button from '../../../shared/ui/Button'
import {
  FocusLayoutIcon,
  LayoutGridIcon,
  MembersIcon,
  MonitorIcon,
  type IconProps
} from '../../../shared/ui/icons'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { focusCandidate, liveCounts } from '../lib/liveShelf'
import type { ScreenEntry } from '../lib/screenWatch'
import { useCallStore, type CallUserInfo } from '../store/callStore'
import { useParticipantStripStore } from '../store/participantStripStore'
import LivesPanel from './LivesPanel'

/** Um lado do seletor Grade/Foco (rótulo some no celular; o nome fica no aria-label). */
function LayoutButton({
  icon: Icon,
  label,
  pressed,
  disabled = false,
  onClick
}: {
  icon: ComponentType<IconProps>
  label: string
  pressed: boolean
  disabled?: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`focus-ring flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-ds-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        pressed ? 'bg-brand text-white' : 'text-secondary hover:bg-fg/10 hover:text-strong'
      }`}
    >
      <Icon size={16} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

/**
 * Barra do palco quando há live: Grade ou Foco, o painel "Lives na call"
 * (quais lives ficam na minha tela) e mostrar ou não quem está sem vídeo.
 */
function StageToolbar({
  screens,
  nameOf
}: {
  screens: ScreenEntry[]
  nameOf: (userId: string) => CallUserInfo
}): React.JSX.Element {
  const focused = useCallStore((s) => s.focusedScreenUserId)
  const setFocused = useCallStore((s) => s.setFocusedScreenUser)
  const showNonVideo = useParticipantStripStore((s) => s.showNonVideo)
  const toggleNonVideo = useParticipantStripStore((s) => s.toggleNonVideo)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(
    (target) => ref.current?.contains(target) ?? false,
    () => setOpen(false),
    { enabled: open }
  )

  const candidate = focusCandidate(screens, focused)
  const inFocus = focused !== null && candidate === focused
  const counts = liveCounts(screens)

  return (
    <div ref={ref} className="relative flex shrink-0 flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Formato do palco"
        className="flex items-center gap-0.5 rounded-lg border border-subtle bg-tertiary p-0.5"
      >
        <LayoutButton
          icon={LayoutGridIcon}
          label="Grade"
          pressed={!inFocus}
          onClick={() => setFocused(null)}
        />
        <LayoutButton
          icon={FocusLayoutIcon}
          label="Foco"
          pressed={inFocus}
          disabled={candidate === null}
          onClick={() => setFocused(candidate)}
        />
      </div>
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
