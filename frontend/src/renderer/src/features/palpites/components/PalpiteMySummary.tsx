import SectionHeader from '../../../shared/ui/SectionHeader'
import type { Palpite } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { isActive } from '../lib/palpites'
import { OTHER_EMPTY, returnedText, summaryLines } from '../lib/resumo'

/**
 * "Seu palpite" em números simples: quanto a pessoa pôs e, enquanto não tem
 * resultado, o que ela ganha ou perde de verdade (líquido, com a escolha do
 * excesso dela). Depois da trava, o que voltou e o que ficou.
 */
function PalpiteMySummary({ palpite }: { palpite: Palpite }): React.JSX.Element | null {
  const my = palpite.my
  if (!my) return null
  const outlook = myOutlook(palpite, my.option, 0, my.excess ?? DEFAULT_EXCESS)
  const lines = summaryLines(palpite, my.option, outlook)
  const back = palpite.status === 'open' ? null : returnedText(outlook)
  const active = isActive(palpite)

  return (
    <section
      aria-label="Seu palpite"
      className="flex flex-col gap-1 rounded-lg border border-subtle bg-fg/5 px-3 py-2"
    >
      <SectionHeader as="h4">Seu palpite</SectionHeader>
      <p className="break-words text-ds-sm font-medium tabular-nums text-strong">{lines.put}</p>
      {active && outlook.otherEmpty && <p className="text-ds-xs text-muted">{OTHER_EMPTY}</p>}
      {active && !outlook.otherEmpty && (
        <ul className="flex flex-col text-ds-sm tabular-nums">
          <li className="break-words text-success">{lines.win}</li>
          <li className="break-words text-danger">{lines.lose}</li>
        </ul>
      )}
      {back && <p className="text-ds-xs text-secondary">{back}</p>}
    </section>
  )
}

export default PalpiteMySummary
