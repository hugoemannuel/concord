import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { createPinnablePanel, type PanelState } from '../../../shared/lib/pinnablePanel'
import { switchScreenSource } from '../lib/screenSourceSwitch'
import { useCallStore } from '../store/callStore'
import LiveOptionsCard from './LiveOptionsCard'

const DELAY_MS = 150
const BLOCKED = 'Você não pode transmitir neste canal'

/** O que o botão da tela precisa para se desenhar, em qualquer barra de chamada. */
export interface ScreenShareTrigger {
  label: string
  /** Sem dica com a live no ar: as opções já aparecem ao passar o mouse. */
  title?: string
  sharing: boolean
  disabled: boolean
  onClick: () => void
  /** Vai no botão: com a live no ar ele abre as opções. */
  popup: { 'aria-haspopup'?: 'dialog'; 'aria-expanded'?: boolean }
}

/**
 * O botão de compartilhar a tela. Sem live, o clique começa uma. Com a live no ar, passar o
 * mouse ou focar mostra as opções dela, e o clique (ou o toque) as deixa abertas: encerrar é
 * uma das opções, nunca o próprio clique.
 */
export default function ScreenShareControl({
  children,
  className = '',
  startLabel = 'Compartilhar tela',
  anchor = 'button'
}: {
  children: (trigger: ScreenShareTrigger) => React.ReactNode
  className?: string
  startLabel?: string
  /** Onde o painel se alinha: ao botão, ou ao começo da fileira (o pai com `relative`). */
  anchor?: 'button' | 'row'
}): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const canStream = useCallStore((s) => s.canStream)
  const sharing = useCallStore((s) => s.isScreenSharing)
  const start = useCallStore((s) => s.startScreenShare)
  const stop = useCallStore((s) => s.stopScreenShare)
  const [state, setState] = useState<PanelState>('closed')
  const [panel] = useState(() => createPinnablePanel({ delay: DELAY_MS, onChange: setState }))
  const root = useRef<HTMLDivElement>(null)

  // A live começou ou acabou (ou o botão saiu da tela): o painel recomeça fechado, antes de
  // a tela ser pintada com ele.
  useLayoutEffect(() => () => panel.close(), [panel, sharing])
  useEffect(() => {
    if (state === 'pinned') root.current?.querySelector<HTMLElement>('[role=dialog] button')?.focus()
  }, [state])

  const visible = state !== 'closed' && sharing && connected
  /** O foco volta ao botão antes: o painel some com ele dentro, e o foco no botão reabriria. */
  const dismiss = (): void => {
    root.current?.querySelector('button')?.focus()
    panel.close()
  }
  useDismiss(
    (target) => root.current?.contains(target) ?? false,
    (reason) => (reason === 'escape' ? dismiss() : panel.close()),
    { enabled: visible && state === 'pinned', event: 'pointerdown' }
  )

  const blocked = !canStream && !sharing
  const trigger: ScreenShareTrigger = {
    label: sharing ? 'Opções da transmissão' : startLabel,
    title: triggerTitle(sharing, blocked, startLabel),
    sharing,
    disabled: !connected || blocked,
    onClick: () => (sharing ? panel.press() : void start()),
    popup: sharing ? { 'aria-haspopup': 'dialog', 'aria-expanded': visible } : {}
  }

  return (
    <div
      ref={root}
      className={`flex ${anchor === 'button' ? 'relative z-30' : ''} ${className}`}
      onMouseEnter={() => panel.pointer(true)}
      onMouseLeave={() => panel.pointer(false)}
      onFocus={(event) => panel.focus((event.target as HTMLElement).matches(':focus-visible'))}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null
        if (!event.currentTarget.contains(next)) panel.blur(next !== null)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !visible) return
        event.stopPropagation()
        dismiss()
      }}
    >
      {children(trigger)}
      {visible && (
        <div
          className={`absolute bottom-full z-30 pb-3 ${
            anchor === 'button' ? 'left-1/2 -translate-x-1/2' : 'left-0'
          }`}
        >
          <LiveOptionsCard
            onSwitch={() => {
              dismiss()
              void switchScreenSource()
            }}
            onStop={() => {
              dismiss()
              stop()
            }}
          />
        </div>
      )}
    </div>
  )
}

function triggerTitle(sharing: boolean, blocked: boolean, startLabel: string): string | undefined {
  if (blocked) return BLOCKED
  return sharing ? undefined : startLabel
}
