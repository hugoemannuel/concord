import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { PlusIcon } from '../../../shared/ui/icons'
import type { CreditsView } from '../api/creditos'
import { blockedMessage, formatBRL } from '../lib/creditos'
import { useCreditosStore } from '../store/creditosStore'
import ExtratoList from './ExtratoList'
import RecargaModal from './RecargaModal'

interface PanelProps {
  view: CreditsView
  entriesDone: boolean
  onAdd(): void
  onMore(): void
}

/** Saldo e botão (lado a lado em tela larga), o aviso de saldo negativo e o extrato. */
export function CreditosPanel({ view, entriesDone, onAdd, onMore }: PanelProps): React.JSX.Element {
  const blocked = view.can_top_up ? '' : blockedMessage(view.blocked)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 rounded-lg bg-fg/5 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-ds-sm text-muted">Seu saldo</p>
          <p
            className={`text-ds-xxl font-bold tabular-nums ${view.balance_cents < 0 ? 'text-danger' : 'text-strong'}`}
          >
            {formatBRL(view.balance_cents)}
          </p>
        </div>
        {view.enabled && (
          <div className="flex flex-col gap-2 lg:items-end">
            <Button
              size="lg"
              icon={PlusIcon}
              className="w-full lg:w-auto"
              disabled={!view.can_top_up}
              onClick={onAdd}
            >
              Adicionar créditos
            </Button>
            {blocked && <p className="text-ds-sm text-muted">{blocked}</p>}
          </div>
        )}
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

/** Configurações → Créditos: saldo, recarga e extrato, ligados ao store. */
function CreditosSection(): React.JSX.Element | null {
  const view = useCreditosStore((s) => s.view)
  const entriesDone = useCreditosStore((s) => s.entriesDone)
  const open = useCreditosStore((s) => s.open)
  const { show, loadMore } = useCreditosStore.getState()

  // Ao abrir a seção, o saldo e o extrato vêm frescos.
  useEffect(() => void useCreditosStore.getState().load(), [])

  if (!view) return null
  return (
    <>
      <CreditosPanel
        view={view}
        entriesDone={entriesDone}
        onAdd={show}
        onMore={() => void loadMore()}
      />
      {open && <RecargaModal view={view} />}
    </>
  )
}

export default CreditosSection
