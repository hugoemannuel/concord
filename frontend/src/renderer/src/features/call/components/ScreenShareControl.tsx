import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { createPinnableHost } from '../../../shared/lib/pinnableHost'
import type { PanelState } from '../../../shared/lib/pinnablePanel'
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

/** Onde o painel se alinha: ao botão, ou ao começo da fileira (o pai com `relative`). */
const ANCHOR = {
  button: { host: 'relative z-30', panel: 'left-1/2 -translate-x-1/2' },
  row: { host: '', panel: 'left-0' }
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
  anchor?: keyof typeof ANCHOR
}): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const canStream = useCallStore((s) => s.canStream)
  const sharing = useCallStore((s) => s.isScreenSharing)
  const start = useCallStore((s) => s.startScreenShare)
  const stop = useCallStore((s) => s.stopScreenShare)
  const [state, setState] = useState<PanelState>('closed')
  const [host] = useState(() => createPinnableHost({ delay: DELAY_MS, onChange: setState }))
  const root = useRef<HTMLDivElement>(null)
  const visible = state !== 'closed' && sharing && connected

  useLayoutEffect(() => {
    host.attach(root.current)
    return () => host.attach(null)
  }, [host])
  // A live começou ou acabou (ou o botão saiu da tela): o painel recomeça fechado, antes de
  // a tela ser pintada com ele.
  useLayoutEffect(() => () => host.close(), [host, sharing])
  useEffect(() => {
    if (state === 'pinned') host.focusPanel()
  }, [host, state])
  // Só fixado: espiando, um Esc dado em outro lugar traria o foco para cá.
  const pinned = visible && state === 'pinned'
  useDismiss(host.contains, host.dismissed, { enabled: pinned, event: 'pointerdown' })

  const trigger: ScreenShareTrigger = sharing
    ? {
        label: 'Opções da transmissão',
        sharing,
        disabled: !connected,
        onClick: host.press,
        popup: { 'aria-haspopup': 'dialog', 'aria-expanded': visible }
      }
    : {
        label: startLabel,
        title: canStream ? startLabel : BLOCKED,
        sharing,
        disabled: !connected || !canStream,
        onClick: () => void start(),
        popup: {}
      }
  /** A ação escolhida fecha o painel antes de agir. */
  const choose = (act: () => void) => (): void => {
    host.dismiss()
    act()
  }

  return (
    <div
      ref={root}
      className={`flex ${ANCHOR[anchor].host} ${className}`}
      {...host.events}
      onKeyDown={visible ? host.onKeyDown : undefined}
    >
      {children(trigger)}
      {visible && (
        <div className={`absolute bottom-full z-30 pb-3 ${ANCHOR[anchor].panel}`}>
          <LiveOptionsCard
            onSwitch={choose(() => void switchScreenSource())}
            onStop={choose(stop)}
          />
        </div>
      )}
    </div>
  )
}
