import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import type { CreditsView, TopUp } from '../api/creditos'
import { useAgora } from '../hooks/useAgora'
import { partialNotice } from '../lib/creditos'
import {
  CANCEL_CONFIRM,
  CRYPTO_SHORT,
  pendingDetail,
  pendingTitle,
  topUpMethod
} from '../lib/metodos'
import { useCreditosStore } from '../store/creditosStore'
import { usePendentesStore } from '../store/pendentesStore'

export interface PendentesListProps {
  pending: TopUp[]
  /** Cripto que chegou a menos, creditada pela metade ou não (só o aviso, sem ações). */
  partial: TopUp[]
  now: number
  /** A linha com a confirmação de cancelar aberta. */
  confirming: string | null
  busy: boolean
  error: string | null
  onContinue(t: TopUp): void
  onAsk(id: string): void
  onConfirm(): void
  onDismiss(): void
}

/** "Pagamentos pendentes": cada recarga esperando pagamento, com "Continuar" e "Cancelar". */
export function PendentesList(p: PendentesListProps): React.JSX.Element | null {
  if (p.pending.length === 0 && p.partial.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <SectionHeader as="h3">Pagamentos pendentes</SectionHeader>
      <ul className="divide-y divide-subtle rounded-lg bg-fg/5">
        {p.pending.map((t) => (
          <li key={t.id} className="flex flex-col gap-3 px-4 py-3">
            <RowText topUp={t} now={p.now} />
            {p.confirming === t.id ? <ConfirmCancel {...p} /> : <RowActions {...p} topUp={t} />}
          </li>
        ))}
        {p.partial.map((t) => (
          <li key={t.id} className="flex flex-col gap-1 px-4 py-3">
            <span className="text-ds-sm font-medium text-strong">{pendingTitle(t)}</span>
            <span className="text-ds-xs text-warning">{partialNotice(t)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function RowText({ topUp, now }: { topUp: TopUp; now: number }): React.JSX.Element {
  const detail = pendingDetail(topUp, now)
  return (
    <span className="min-w-0">
      <span className="block text-ds-sm font-medium text-strong">{pendingTitle(topUp)}</span>
      {detail && <span className="block break-words text-ds-xs text-muted">{detail}</span>}
      {topUpMethod(topUp) === 'crypto' && (
        <span className="block text-ds-xs text-warning">{CRYPTO_SHORT}</span>
      )}
    </span>
  )
}

function RowActions(p: PendentesListProps & { topUp: TopUp }): React.JSX.Element {
  return (
    <div className="flex gap-2 sm:self-end">
      <Button className="flex-1 sm:flex-none" onClick={() => p.onContinue(p.topUp)}>
        Continuar
      </Button>
      <Button variant="ghost" className="flex-1 sm:flex-none" onClick={() => p.onAsk(p.topUp.id)}>
        Cancelar
      </Button>
    </div>
  )
}

function ConfirmCancel(p: PendentesListProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-ds-sm text-normal">{CANCEL_CONFIRM}</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" disabled={p.busy} onClick={p.onDismiss}>
          Voltar
        </Button>
        <Button variant="danger" loading={p.busy} onClick={p.onConfirm}>
          Cancelar pagamento
        </Button>
      </div>
      {p.error && (
        <p role="alert" className="text-ds-sm text-danger">
          {p.error}
        </p>
      )}
    </div>
  )
}

/** A lista ligada aos stores: "Continuar" reabre a espera; "Cancelar" pede confirmação. */
function PagamentosPendentes({ view }: { view: CreditsView }): React.JSX.Element | null {
  const now = useAgora(30_000)
  const s = usePendentesStore()
  return (
    <PendentesList
      pending={view.pending}
      partial={view.partial ?? []}
      now={now}
      confirming={s.confirming}
      busy={s.busy}
      error={s.error}
      onContinue={(t) => useCreditosStore.getState().resume(t)}
      onAsk={s.ask}
      onConfirm={() => void s.cancel()}
      onDismiss={s.dismiss}
    />
  )
}

export default PagamentosPendentes
