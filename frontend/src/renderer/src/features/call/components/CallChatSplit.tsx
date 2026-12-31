import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'
import { useResizeGesture, type ResizeActions } from '../hooks/useResizeGesture'
import { CALL_MIN_PX, CHAT_MIN_PX, SPLIT_QUERY, splitKeyStep, splitShare } from '../lib/callSplit'
import { useLiveSizeStore } from '../store/liveSizeStore'
import SplitHandle from './SplitHandle'

const SHARE = '--call-share'

const percent = (share: number): number => Math.round(share * 100)

/**
 * A chamada em cima e a conversa embaixo, com a divisória entre as duas. No
 * padrão a chamada ocupa tudo e a conversa nem é montada (montada, ela marcaria
 * as mensagens como lidas sem ninguém ver); puxar a divisória para cima a abre.
 * Janela pequena: só a chamada, como sempre.
 */
export default function CallChatSplit({
  call,
  chat
}: {
  call: ReactNode
  chat: ReactNode
}): React.JSX.Element {
  const roomy = useMediaQuery(SPLIT_QUERY, true)
  const saved = useLiveSizeStore((s) => s.split) ?? 1
  const setSize = useLiveSizeStore((s) => s.setSize)
  const resetSize = useLiveSizeStore((s) => s.resetSize)
  const ref = useRef<HTMLDivElement>(null)
  // Só muda quando a conversa abre ou fecha no meio do arrasto (null = sem arrasto).
  const [draggedOpen, setDraggedOpen] = useState<boolean | null>(null)
  const share = roomy ? saved : 1
  const open = draggedOpen ?? share < 1
  const total = (): number => ref.current?.clientHeight ?? 0

  const show = (size: number, handle: HTMLElement): void => {
    ref.current?.style.setProperty(SHARE, String(size))
    handle.setAttribute('aria-valuenow', String(percent(size)))
  }

  const actions: ResizeActions = {
    begin: (from) => {
      const start = share * total()
      return (p) => splitShare(start + p.y - from.y, total())
    },
    preview: (size, handle) => {
      show(size, handle)
      setDraggedOpen(size < 1)
    },
    commit: (size, handle) => {
      show(size, handle)
      setDraggedOpen(null)
      setSize('split', size)
    },
    cancel: (handle) => {
      show(share, handle)
      setDraggedOpen(null)
    },
    reset: () => resetSize('split'),
    keyStep: (key) => splitKeyStep(share, key, total())
  }
  const handlers = useResizeGesture(actions, roomy)

  return (
    <div
      ref={ref}
      style={{ [SHARE]: share } as CSSProperties}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        className="relative flex flex-col overflow-hidden bg-primary"
        style={{
          flex: `0 1 calc(var(${SHARE}) * 100%)`,
          minHeight: open ? CALL_MIN_PX : 0
        }}
      >
        {call}
      </div>
      {roomy && (
        <SplitHandle
          direction="column"
          label="Altura da chamada"
          value={percent(share)}
          min={0}
          max={100}
          className="border-t border-subtle bg-primary"
          handlers={handlers}
        />
      )}
      {open && (
        <div className="flex flex-1 flex-col" style={{ minHeight: CHAT_MIN_PX }}>
          {chat}
        </div>
      )}
    </div>
  )
}
