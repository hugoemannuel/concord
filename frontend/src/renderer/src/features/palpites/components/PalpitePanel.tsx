import { useEffect, useId, useRef, useState } from 'react'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery'
import { useNow } from '../../../shared/hooks/useNow'
import { modalStack } from '../../../shared/lib/modalStack'
import CloseButton from '../../../shared/ui/CloseButton'
import MobileSheet from '../../../shared/ui/MobileSheet'
import type { CallUserInfo } from '../../call/lib/callTypes'
import { usePalpitePanel } from '../hooks/usePalpitePanel'
import { shouldHidePanel } from '../lib/palpites'
import CriarPalpiteModal from './CriarPalpiteModal'
import PalpitePanelBody from './PalpitePanelBody'

/** Tela estreita: o painel é folha de baixo e tocar fora fecha. */
const NARROW = '(max-width: 767px)'

/**
 * Painel do palpite da live em foco: ao lado do vídeo (~320 px) do md em
 * diante; abaixo disso, folha de baixo (MobileSheet). Esc recolhe; no
 * celular, tocar fora também.
 */
function PalpitePanel({ sharer }: { sharer: CallUserInfo }): React.JSX.Element | null {
  const panel = usePalpitePanel(sharer.id)
  if (!panel.open) return null
  return <OpenPanel sharer={sharer} panel={panel} />
}

function OpenPanel({
  sharer,
  panel
}: {
  sharer: CallUserInfo
  panel: ReturnType<typeof usePalpitePanel>
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [creating, setCreating] = useState(false)
  const narrow = useMediaQuery(NARROW)
  const now = useNow(1000)

  // Abriu: o foco vai para o painel (teclado e leitor de tela chegam nele).
  useEffect(() => ref.current?.focus(), [])

  useDismiss(
    (target) => Boolean(ref.current?.contains(target)),
    (reason) => {
      const focused = Boolean(ref.current?.contains(document.activeElement))
      const escape = reason === 'escape'
      if (shouldHidePanel({ modalOpen: modalStack.hasOpen(), narrow, escape, focused })) panel.hide()
    },
    { event: 'pointerdown' }
  )

  return (
    <MobileSheet>
      {/* div (e não aside): a MobileSheet mira o último div filho. md:mt-6: ao
          lado da live, começa abaixo do selo do tempo da call (canto de cima). */}
      <div
        ref={ref}
        role="region"
        tabIndex={-1}
        aria-labelledby={titleId}
        className="focus-ring-inset flex w-80 shrink-0 flex-col md:mt-6 overflow-hidden rounded-xl border border-subtle bg-floating shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-subtle px-4 py-2">
          <h2 id={titleId} className="text-ds-sm font-semibold text-strong">
            Palpite
          </h2>
          <CloseButton onClick={panel.hide} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <PalpitePanelBody
            palpite={panel.palpite}
            points={panel.points}
            myId={panel.myId}
            canModerate={panel.canModerate}
            now={now}
            busy={panel.busy}
            error={panel.error}
            nameOf={panel.nameOf}
            actions={{ ...panel.actions, onCreate: () => setCreating(true) }}
          />
        </div>
      </div>
      {creating && (
        <CriarPalpiteModal
          sharer={sharer}
          windows={panel.points?.windows}
          lolAvailable={panel.lolAvailable}
          busy={panel.busy}
          error={panel.error}
          onSubmit={panel.submit}
          onClose={() => setCreating(false)}
        />
      )}
    </MobileSheet>
  )
}

export default PalpitePanel
