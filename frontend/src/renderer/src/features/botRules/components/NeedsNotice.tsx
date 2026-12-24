import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { AlertCircleIcon } from '../../../shared/ui/icons'
import { useBusy } from '../../bots/hooks/useBusy'
import type { BotRule } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { needsOf } from '../lib/needs'

/** O que falta para estas regras funcionarem, com o botão que resolve. */
export default function NeedsNotice({ rules, place }: { rules: BotRule[]; place: BotPlace }): React.JSX.Element | null {
  const { busy, run } = useBusy()
  const needs = needsOf(rules, place.access, place.places)
  if (needs.length === 0) return null
  return (
    <ul aria-label="Falta para funcionar" className="flex flex-col gap-2">
      {needs.map((need) => (
        <li
          key={need.id}
          className="flex min-w-0 flex-col gap-2 rounded-lg bg-warning/10 p-3 text-ds-sm text-normal sm:flex-row sm:items-center"
        >
          <span className="flex min-w-0 flex-1 items-start gap-2">
            <AlertCircleIcon size={16} className="mt-0.5 shrink-0 text-warning" />
            <span className="min-w-0">{need.text}</span>
          </span>
          <Button
            variant="secondary"
            size="sm"
            loading={busy}
            className="shrink-0 self-start max-sm:min-h-10 sm:self-center"
            onClick={() =>
              void run(async () => {
                await place.fix(need.id, rules)
                showToast.success('Pronto, resolvido.')
              })
            }
          >
            {need.fix}
          </Button>
        </li>
      ))}
    </ul>
  )
}
