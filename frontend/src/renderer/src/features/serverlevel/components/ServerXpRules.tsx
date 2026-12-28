import Fold from '../../../shared/ui/Fold'
import SectionHeader from '../../../shared/ui/SectionHeader'
import {
  limitText,
  SERVER_XP_EXCLUSIONS,
  SERVER_XP_NOTE,
  SERVER_XP_RULES,
  serverLevelCost,
  xpText
} from '../lib/serverXpRules'

/**
 * Como o servidor ganha XP: o que cada pessoa soma, com o valor e o limite
 * por dia, e (recolhido) o que não conta. A mesma explicação no cartão que
 * abre no mouse, no modal "Nível do servidor" e nas configurações.
 */
function ServerXpRules({ level }: { level: number }): React.JSX.Element {
  return (
    <section className="min-w-0 text-ds-sm text-normal">
      <SectionHeader as="h3" className="mb-1">
        Como o servidor ganha XP
      </SectionHeader>
      <table className="w-full border-collapse text-ds-xs">
        <thead>
          <tr className="text-muted">
            <th scope="col" className="py-1 pr-2 text-left font-medium">
              O que cada pessoa faz
            </th>
            <th scope="col" className="py-1 pr-2 text-right font-medium">
              XP
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Limite por dia
            </th>
          </tr>
        </thead>
        <tbody>
          {SERVER_XP_RULES.map((rule) => (
            <tr key={rule.source} className="border-t border-subtle">
              <th scope="row" className="py-1 pr-2 text-left font-normal">
                {rule.label}
              </th>
              <td className="whitespace-nowrap py-1 pr-2 text-right font-semibold tabular-nums text-strong">
                {xpText(rule)}
              </td>
              <td className="whitespace-nowrap py-1 text-right tabular-nums text-muted">
                {limitText(rule)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-ds-xs text-muted">{SERVER_XP_NOTE}</p>
      <Fold title="O que não conta">
        <ul className="flex list-disc flex-col gap-1 pl-4 text-ds-xs text-secondary">
          {SERVER_XP_EXCLUSIONS.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p className="mt-2 text-ds-xs text-secondary">{serverLevelCost(level)}</p>
      </Fold>
    </section>
  )
}

export default ServerXpRules
