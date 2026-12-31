import { useRef, type CSSProperties, type ReactNode } from 'react'
import SplitHandle from '../../call/components/SplitHandle'
import { useResizeGesture } from '../../call/hooks/useResizeGesture'
import { clampTo, sizeKeyStep } from '../../call/lib/liveSize'
import { useLiveSizeStore } from '../../call/store/liveSizeStore'
import { selectSidebarWidth, useSidebarWidthStore } from '../../../shared/store/sidebarWidthStore'
import { VOICE_CHAT_STEP, voiceChatRange, voiceChatWidth } from '../lib/voiceChatWidth'

const WIDTH = '--chat-w'
/** A divisória fica à esquerda do chat: a seta para a esquerda alarga. */
const MIRROR: Record<string, string> = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }

/**
 * A coluna do chat ao lado da chamada, com a divisória na borda de dentro:
 * alargar o chat diminui a live, que segue na proporção dela. Durante o arrasto
 * só a variável CSS da largura muda.
 */
export default function VoiceChatColumn({
  label,
  children
}: {
  label: string
  children: ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLElement>(null)
  const saved = useLiveSizeStore((s) => s.chat)
  const setSize = useLiveSizeStore((s) => s.setSize)
  const resetSize = useLiveSizeStore((s) => s.resetSize)
  const viewport = useSidebarWidthStore((s) => s.viewport)
  const channels = useSidebarWidthStore(selectSidebarWidth('channels'))
  const width = voiceChatWidth(saved, viewport, channels)
  const { min, max } = voiceChatRange(viewport, channels)

  const show = (size: number, handle: HTMLElement): void => {
    ref.current?.style.setProperty(WIDTH, `${size}px`)
    handle.setAttribute('aria-valuenow', String(size))
  }
  const handlers = useResizeGesture({
    begin: (from) => (p) => Math.round(clampTo(width + from.x - p.x, min, max)),
    preview: show,
    commit: (size, handle) => {
      show(size, handle)
      setSize('chat', size)
    },
    cancel: (handle) => show(width, handle),
    reset: () => resetSize('chat'),
    keyStep: (key) => sizeKeyStep(width, MIRROR[key] ?? key, { min, max, step: VOICE_CHAT_STEP })
  })

  return (
    <aside
      ref={ref}
      aria-label={label}
      style={{ [WIDTH]: `${width}px`, width: `var(${WIDTH})` } as CSSProperties}
      className="relative flex shrink-0 flex-col border-l border-subtle bg-primary"
    >
      <SplitHandle
        direction="row"
        label="Largura do chat"
        value={width}
        min={min}
        max={max}
        className="absolute inset-y-0 -left-1"
        handlers={handlers}
      />
      {children}
    </aside>
  )
}
