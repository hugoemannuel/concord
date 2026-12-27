import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { quickItems, type QuickItem } from '../lib/activitySettingsView'
import { isSharing } from '../lib/activityPrefs'
import { useActivityPrefsStore } from '../store/activityPrefsStore'
import { usePresenceActivityStore } from '../store/presenceActivityStore'
import { useListeningStore } from '../store/listeningStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { insideAny } from '../../../shared/lib/dismiss'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import {
  CodeIcon,
  GamepadIcon,
  MusicNoteIcon,
  PauseIcon,
  SlidersIcon
} from '../../../shared/ui/icons'
import GameIcon from './GameIcon'
import MusicIcon from './MusicIcon'

const WIDTH = 300
const GAP = 8
const MARGIN = 8

export function QuickRow({ item }: { item: QuickItem }): React.JSX.Element {
  const setItem = useActivityPrefsStore((s) => s.setItem)
  return (
    <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fg/5"
      >
        {item.kind === 'musica' ? (
          <MusicIcon app={item.name} className="h-5 w-5" />
        ) : (
          <GameIcon
            name={item.name}
            kind={item.kind === 'app' ? 'app' : 'game'}
            className="h-5 w-5"
          />
        )}
      </span>
      <span className={`min-w-0 flex-1 ${item.hidden ? 'opacity-60' : ''}`}>
        <span className="block truncate text-ds-sm font-medium text-strong">{item.name}</span>
        <span className="block truncate text-ds-xs text-muted">{item.detail}</span>
      </span>
      <Button
        variant="secondary"
        size="sm"
        aria-label={`${item.hidden ? 'Mostrar' : 'Esconder'} ${item.name}`}
        onClick={() => setItem(item.key, { on: item.hidden })}
      >
        {item.hidden ? 'Mostrar' : 'Esconder'}
      </Button>
    </div>
  )
}

const ACTION_CLASS =
  'focus-ring flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-ds-sm text-normal transition-colors hover:bg-fg/10'

/** O menu: o que roda agora (esconder/mostrar), pausar tudo e ir às Configurações. */
function QuickPanel({
  items,
  anchor,
  onClose
}: {
  items: QuickItem[]
  anchor: HTMLElement
  onClose: () => void
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const paused = useActivityPrefsStore((s) => s.pausedUntil !== null && s.pausedUntil > Date.now())
  const { pause, resume } = useActivityPrefsStore.getState()
  const openSettings = useSettingsStore((s) => s.openSettings)
  useDismiss((target) => insideAny([ref.current, anchor], target), onClose)

  const rect = anchor.getBoundingClientRect()
  const left = Math.min(Math.max(MARGIN, rect.left), window.innerWidth - WIDTH - MARGIN)
  const bottom = window.innerHeight - rect.top + GAP
  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label="Sua atividade agora"
      style={{ width: Math.min(WIDTH, window.innerWidth - 2 * MARGIN), left, bottom }}
      className="fixed z-50 flex flex-col gap-1 rounded-lg border border-subtle bg-floating p-2 shadow-2xl"
    >
      <p className="px-2 pt-1 text-ds-xs font-semibold text-muted uppercase">Sua atividade agora</p>
      {items.map((item) => (
        <QuickRow key={item.key} item={item} />
      ))}
      <div className="mx-2 my-1 h-px bg-fg/10" />
      <button type="button" className={ACTION_CLASS} onClick={paused ? resume : pause}>
        <PauseIcon size={16} />
        {paused ? 'Retomar agora' : 'Pausar tudo por 1 hora'}
      </button>
      <button
        type="button"
        className={ACTION_CLASS}
        onClick={() => {
          onClose()
          openSettings('activity')
        }}
      >
        <SlidersIcon size={16} />
        Configurar atividade
      </button>
    </div>,
    document.body
  )
}

/**
 * Atalho na barra do usuário (só com algo detectado): abre o menu para
 * esconder o que roda agora ou pausar tudo, sem ir às Configurações.
 */
export function ActivityQuickButton(): React.JSX.Element | null {
  const game = usePresenceActivityStore((s) => s.detected)
  const track = useListeningStore((s) => s.detected)
  const prefs = useActivityPrefsStore()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const items = quickItems(prefs, { game, track }, Date.now())
  if (items.length === 0) return null
  const sharing = isSharing(prefs, Date.now())
  const icon = game ? (game.kind === 'app' ? CodeIcon : GamepadIcon) : MusicNoteIcon
  return (
    <>
      <IconButton
        icon={icon}
        label="Sua atividade"
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={`shrink-0 @max-[239px]:hidden ${sharing ? '' : 'opacity-50'}`}
      />
      {anchor && <QuickPanel items={items} anchor={anchor} onClose={() => setAnchor(null)} />}
    </>
  )
}
