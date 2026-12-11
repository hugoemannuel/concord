import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { HeartIcon, PlusIcon } from '../../../shared/ui/icons'
import type { CreditsView } from '../api/creditos'
import { blockedMessage } from '../lib/creditos'
import { formatPontos } from '../lib/pontos'
import { canSendGift } from '../lib/presente'
import { canSendOwn } from '../lib/transferir'
import { useCreditosStore } from '../store/creditosStore'
import { usePresenteStore } from '../store/presenteStore'
import ExtratoList from './ExtratoList'
import PagamentosPendentes from './PagamentosPendentes'
import RecargaModal from './RecargaModal'
import PresenteModal from './PresenteModal'

interface PanelProps {
  view: CreditsView
  entriesDone: boolean
  onAdd(): void
  onMore(): void
  /** "Enviar presente": comprar pontos para um amigo ou enviar do próprio saldo. */
  onGift?(): void
  /** "Pagamentos pendentes" (entre o saldo e o extrato). */
  pending?: React.ReactNode
}

/**
 * Saldo e botões (lado a lado em tela larga), o aviso de saldo negativo, os
 * pagamentos pendentes e o extrato.
 */
export function CreditosPanel({
  view,
  entriesDone,
  onAdd,
  onMore,
  onGift,
  pending
}: PanelProps): React.JSX.Element {
  const blocked = view.can_top_up ? '' : blockedMessage(view.blocked)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 rounded-lg bg-fg/5 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="shrink-0">
          <p className="text-ds-sm text-muted">Seu saldo</p>
          <p
            className={`whitespace-nowrap text-ds-xxl font-bold tabular-nums ${view.balance_cents < 0 ? 'text-danger' : 'text-strong'}`}
          >
            {formatPontos(view.balance_cents)}
          </p>
        </div>
        <div className="flex flex-col gap-2 lg:items-end">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:justify-end">
            {view.enabled && (
              <Button
                size="lg"
                icon={PlusIcon}
                className="w-full sm:w-auto"
                disabled={!view.can_top_up}
                onClick={onAdd}
              >
                Comprar pontos
              </Button>
            )}
            {(view.enabled || canSendOwn(view)) && onGift && (
              <Button
                size="lg"
                variant="secondary"
                icon={HeartIcon}
                className="w-full sm:w-auto"
                disabled={!canSendGift(view)}
                onClick={onGift}
              >
                Enviar presente
              </Button>
            )}
          </div>
          {view.enabled && blocked && <p className="text-ds-sm text-muted">{blocked}</p>}
        </div>
      </div>
      {view.balance_cents < 0 && (
        <p className="rounded-lg bg-warning/10 px-4 py-3 text-ds-sm text-warning">
          Seu saldo ficou negativo por causa de um estorno. Ele volta ao normal na próxima compra.
        </p>
      )}
      {pending}
      <section className="flex flex-col gap-2">
        <SectionHeader as="h3">Extrato</SectionHeader>
        <ExtratoList entries={view.entries} done={entriesDone} onMore={onMore} />
      </section>
    </div>
  )
}

/** As janelas abertas: "Comprar pontos" e "Enviar presente". */
function CreditosModals({ view }: { view: CreditsView }): React.JSX.Element {
  const recharging = useCreditosStore((s) => s.open)
  const gifting = usePresenteStore((s) => s.open)
  return (
    <>
      {recharging && <RecargaModal view={view} />}
      {gifting && <PresenteModal />}
    </>
  )
}

/** Configurações → Pontos: saldo, compra e extrato, ligados ao store. */
function CreditosSection(): React.JSX.Element | null {
  const view = useCreditosStore((s) => s.view)
  const entriesDone = useCreditosStore((s) => s.entriesDone)
  const { show, loadMore } = useCreditosStore.getState()

  // Ao abrir a seção, o saldo e o extrato vêm frescos.
  useEffect(() => void useCreditosStore.getState().load(), [])

  if (!view) return null
  return (
    <>
      <CreditosPanel
        view={view}
        entriesDone={entriesDone}
        onAdd={() => show()}
        onGift={() => usePresenteStore.getState().show()}
        onMore={() => void loadMore()}
        pending={<PagamentosPendentes view={view} />}
      />
      <CreditosModals view={view} />
    </>
  )
}

export default CreditosSection
