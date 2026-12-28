import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../hooks/useDismiss'
import { insideAny } from '../lib/dismiss'
import { cardPlacement, createHoverCard, type CardSide } from '../lib/hoverCard'
import CloseButton from './CloseButton'

const WIDTH = 320
const OPEN_DELAY_MS = 300
const CLOSE_DELAY_MS = 200

export interface HoverCardTrigger {
  /** Para o `aria-describedby` do botão: o resumo, lido mesmo com o cartão fechado. */
  describedBy: string
  open: boolean
  /** Para o `onClick` do botão que abre o cartão. Botão que faz outra coisa não usa. */
  toggle: () => void
}

interface HoverCardProps {
  /** Título do cartão. */
  label: string
  /** O essencial numa frase, para o leitor de tela. */
  summary: string
  /** Conteúdo: só monta com o cartão aberto. */
  card: ReactNode
  /** 'right' (padrão) abre ao lado; 'bottom', embaixo. Sem espaço, onde couber. */
  side?: CardSide
  className?: string
  /** O gatilho (um botão). */
  children: (trigger: HoverCardTrigger) => ReactNode
}

/**
 * Cartão de explicação em volta de um botão. Abre com o mouse parado em cima,
 * com o foco do teclado (sem tirar o foco de onde está) ou, se o botão usar
 * `toggle`, com clique, toque e Enter: aí ele fica preso, recebe o foco e
 * fecha no X, no Esc ou clicando fora.
 */
function HoverCard({
  label,
  summary,
  card,
  side,
  className = '',
  children
}: HoverCardProps): React.JSX.Element {
  const [state, setState] = useState({ open: false, pinned: false })
  const [control] = useState(() =>
    createHoverCard({
      openDelay: OPEN_DELAY_MS,
      closeDelay: CLOSE_DELAY_MS,
      onChange: setState
    })
  )
  // Em estado (não ref): o cartão mede o gatilho ao desenhar.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const summaryId = useId()
  const isInside = (target: Node | null): boolean =>
    target !== null && insideAny([root, panel.current], target)

  useEffect(() => () => control.cancel(), [control])

  const closeToTrigger = (): void => {
    // Antes de fechar: o cartão some com o foco nele, então o foco volta ao botão.
    if (panel.current?.contains(document.activeElement))
      root?.querySelector('button')?.focus({ preventScroll: true })
    control.close()
  }

  useDismiss(
    isInside,
    (reason, event) => {
      if (reason === 'outside') return control.close()
      // O modal ou o menu de baixo não fecha junto.
      event.preventDefault()
      closeToTrigger()
    },
    { enabled: state.open, event: 'pointerdown' }
  )

  return (
    <div
      ref={setRoot}
      className={className}
      // No toque quem abre é o clique: sem isso o cartão piscaria antes dele.
      onPointerEnter={(e) => e.pointerType === 'mouse' && control.pointer(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && control.pointer(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && control.focus(true)}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null
        if (isInside(next)) return
        control.focus(false)
        if (next) control.close()
      }}
      onClick={(e) => root?.contains(e.target as Node) && control.release()}
    >
      {children({ describedBy: summaryId, open: state.open, toggle: control.toggle })}
      <span id={summaryId} hidden>
        {summary}
      </span>
      {state.open && root && (
        <HoverCardPanel
          anchor={root}
          label={label}
          side={side}
          pinned={state.pinned}
          onClose={closeToTrigger}
          panelRef={panel}
        >
          {card}
        </HoverCardPanel>
      )}
    </div>
  )
}

/**
 * O cartão em si, num portal: a barra lateral rola e cortaria um filho
 * absoluto. Exportado para o teste (o SSR não abre o cartão).
 */
export function HoverCardPanel({
  anchor,
  label,
  side,
  pinned,
  onClose,
  panelRef,
  children
}: {
  anchor: HTMLElement
  label: string
  side?: CardSide
  pinned: boolean
  onClose: () => void
  panelRef: RefObject<HTMLDivElement | null>
  children: ReactNode
}): React.JSX.Element {
  const titleId = useId()
  // Acompanha o gatilho se a janela muda ou a lista rola.
  const [, reposition] = useState(0)
  useEffect(() => {
    const onMove = (): void => reposition((n) => n + 1)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [])
  // Só quem abriu de propósito leva o foco; passar o mouse não rouba o foco.
  useEffect(() => {
    if (pinned) panelRef.current?.focus({ preventScroll: true })
  }, [pinned, panelRef])

  const view = { width: window.innerWidth, height: window.innerHeight }
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      style={cardPlacement(anchor.getBoundingClientRect(), WIDTH, view, side)}
      className="app-no-drag fixed z-50 cursor-default overflow-y-auto overscroll-contain rounded-lg border border-subtle bg-floating p-3 text-left shadow-2xl focus:outline-none"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id={titleId} className="min-w-0 text-ds-md font-semibold text-strong">
          {label}
        </h2>
        {pinned && <CloseButton onClick={onClose} />}
      </div>
      {children}
    </div>,
    document.body
  )
}

export default HoverCard
