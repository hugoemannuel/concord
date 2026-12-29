import { useRouter } from 'expo-router'
import { LinkRow, Section, TileGrid } from '../../../team/components/kit/Blocks'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchOverview } from '../../api/admin'
import { clockLabel } from '../../lib/format'
import { overviewTiles } from '../../lib/overview'
import { TEAM_SHORTCUTS } from '../../lib/teamTools'

/** Aba Visão geral: os números do app (o servidor guarda 30 s em cache) e as ferramentas do time. */
export function OverviewTab() {
  const router = useRouter()
  const { state, busy, reload } = useLoad(fetchOverview, 'visao-geral')
  return (
    <ScrollPane busy={busy} onReload={reload}>
      <Section title="Números">
        <LoadPane state={state} onRetry={reload}>
          {(data) => (
            <>
              <Notice>Atualizado às {clockLabel(data.generated_at)}</Notice>
              <TileGrid tiles={overviewTiles(data)} />
            </>
          )}
        </LoadPane>
      </Section>
      <Section title="Ferramentas do time">
        {TEAM_SHORTCUTS.map((s) => (
          <LinkRow key={s.label} title={s.label} detail={s.description} onPress={() => router.push(s.to)} />
        ))}
      </Section>
    </ScrollPane>
  )
}
