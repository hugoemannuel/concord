import { ClockIcon, MembersIcon } from '../../../shared/ui/icons'
import { startsLabel } from '../lib/matches'

/** Horário e uma segunda informação (vagas livres, confirmados). */
function MatchMeta({ startsAt, extra }: { startsAt: string; extra: string }): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-ds-sm text-secondary">
      <span className="inline-flex items-center gap-1.5">
        <ClockIcon size={16} />
        {startsLabel(startsAt)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <MembersIcon size={16} />
        {extra}
      </span>
    </div>
  )
}

export default MatchMeta
