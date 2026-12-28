import { COLLECTION_HOW } from '../../lib/collection'
import type { ApmView } from '../../lib/apmUrl'

/** Período sem dado: diz que não há e como o dado entra. */
export function EmptyPeriod({ view }: { view: ApmView }): React.JSX.Element {
  const { empty, how } = COLLECTION_HOW[view]
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface p-6 text-center">
      <p className="text-ds-md font-medium text-strong">{empty}</p>
      <p className="mx-auto max-w-prose text-ds-sm text-muted">
        {how} Tudo fica guardado por 14 dias.
      </p>
    </div>
  )
}
