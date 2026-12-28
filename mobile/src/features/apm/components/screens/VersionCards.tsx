import { Section } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { Notice } from '../../../team/components/kit/LoadPane'
import type { RenderVersionRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { targetName, versionName } from '../../lib/apmNames'

/** "O app está travando para quem?": por aparelho e versão, sem dizer de que pessoa. */
export function VersionCards({ rows }: { rows: RenderVersionRow[] }) {
  return (
    <Section title="Por aparelho e versão" hint="Somado por hora: um trecho curto mostra a hora inteira.">
      {rows.length === 0 ? <Notice>Nenhuma versão medida neste período ainda.</Notice> : null}
      {rows.map((v) => (
        <FactCard
          key={`${v.target}:${v.app_version}`}
          title={`${targetName(v.target)}, ${versionName(v.app_version)}`}
          facts={[
            { label: 'Engasgaram', value: formatPct(v.slow_pct) },
            { label: '95% em até', value: formatDuration(v.p95_ms) },
            { label: 'Pior caso', value: formatDuration(v.max_ms) },
            { label: 'Desenhos', value: formatCount(v.renders) }
          ]}
        />
      ))}
    </Section>
  )
}
