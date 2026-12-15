import Button from '../../../../shared/ui/Button'
import { RefreshIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { StatTile, TileGrid } from '../../../../shared/ui/StatTile'
import { useOverview } from '../../hooks/useOverview'
import { clockLabel } from '../../lib/format'
import { overviewTiles } from '../../lib/overview'
import { LoadError, Loading } from '../LoadNotice'
import { TeamTools } from './TeamTools'

/** Aba Visão geral: os números do app e as ferramentas do time. */
export default function OverviewTab(): React.JSX.Element {
  const { state, busy, reload } = useOverview()
  return (
    <>
      <section aria-labelledby="admin-numeros" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader as="h2" id="admin-numeros">
            Números
          </SectionHeader>
          <div className="flex items-center gap-3">
            {state.status === 'ready' && (
              <p className="text-ds-xs text-muted">
                Atualizado às {clockLabel(state.data.generated_at)}
              </p>
            )}
            <Button variant="ghost" size="sm" icon={RefreshIcon} loading={busy} onClick={reload}>
              Atualizar
            </Button>
          </div>
        </div>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && <LoadError onRetry={reload} />}
        {state.status === 'ready' && (
          <TileGrid>
            {overviewTiles(state.data).map((t) => (
              <StatTile key={t.label} label={t.label} value={t.value} hint={t.hint} />
            ))}
          </TileGrid>
        )}
      </section>
      <TeamTools />
    </>
  )
}
