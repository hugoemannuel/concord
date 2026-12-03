import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { ForwardIcon, HeartIcon, PlusIcon } from '../../../shared/ui/icons'
import type { CreditsView } from '../api/creditos'
import { blockedMessage, formatBRL } from '../lib/creditos'
import { canTransfer } from '../lib/transferir'
import { useCreditosStore } from '../store/creditosStore'
import { useTransferirStore } from '../store/transferirStore'
import ExtratoList from './ExtratoList'
import RecargaModal from './RecargaModal'
import TransferirModal from './TransferirModal'

interface PanelProps {
  view: CreditsView
  entriesDone: boolean
  onAdd(): void
  onMore(): void
  /** "Dar de presente" (só com a recarga ligada). */
  onGift?(): void
  /** "Transferir" (vale mesmo com a recarga desligada: é o saldo que já existe). */
  onTransfer?(): void
}

/** Saldo e botões (lado a lado em tela larga), o aviso de saldo negativo e o extrato. */
export function CreditosPanel({
  view,
  entriesDone,
  onAdd,
  onMore,
  onGift,
  onTransfer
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
            {formatBRL(view.balance_cents)}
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
                Adicionar créditos
              </Button>
            )}
            {view.enabled && onGift && (
              <Button
                size="lg"
                variant="secondary"
                icon={HeartIcon}
                className="w-full sm:w-auto"
                disabled={!view.can_top_up}
                onClick={onGift}
              >
                Dar de presente
              </Button>
            )}
            {onTransfer && (
              <Button
                size="lg"
                variant="secondary"
                icon={ForwardIcon}
                className="w-full sm:w-auto"
                disabled={!canTransfer(view)}
                onClick={onTransfer}
              >
                Transferir
              </Button>
            )}
          </div>
          {view.enabled && blocked && <p className="text-ds-sm text-muted">{blocked}</p>}
        </div>
      </div>
      {view.balance_cents < 0 && (
        <p className="rounded-lg bg-warning/10 px-4 py-3 text-ds-sm text-warning">
          Seu saldo ficou negativo por causa de um estorno. Ele volta ao normal na próxima recarga.
        </p>
      )}
      <section className="flex flex-col gap-2">
        <SectionHeader as="h3">Extrato</SectionHeader>
        <ExtratoList entries={view.entries} done={entriesDone} onMore={onMore} />
      </section>
    </div>
  )
}

/** As janelas abertas: recarga (ou presente) e transferência. */
function CreditosModals({ view }: { view: CreditsView }): React.JSX.Element {
  const recharging = useCreditosStore((s) => s.open)
  const transferring = useTransferirStore((s) => s.open)
  return (
    <>
      {recharging && <RecargaModal view={view} />}
      {transferring && <TransferirModal />}
    </>
  )
}

/** Configurações → Créditos: saldo, recarga e extrato, ligados ao store. */
function CreditosSection(): React.JSX.Element | null {
  const view = useCreditosStore((s) => s.view)
  const entriesDone = useCreditosStore((s) => s.entriesDone)
  const { show, showGift, loadMore } = useCreditosStore.getState()

  // Ao abrir a seção, o saldo e o extrato vêm frescos.
  useEffect(() => void useCreditosStore.getState().load(), [])

  if (!view) return null
  return (
    <>
      <CreditosPanel
        view={view}
        entriesDone={entriesDone}
        onAdd={() => show()}
        onGift={() => showGift()}
        onTransfer={() => useTransferirStore.getState().show()}
        onMore={() => void loadMore()}
      />
      <CreditosModals view={view} />
    </>
  )
}

export default CreditosSection
