import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useNow } from '../../../../shared/hooks/useNow'
import { SelectField } from '../../../../shared/ui/SelectField'
import { Tag } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { ChipsField } from '../../../team/components/kit/Fields'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { errorRoute } from '../../../team/lib/teamArea'
import { getErrorGroups, type ErrorGroup, type ErrorGroupsReport, type ErrorSource } from '../../api/errorPanel'
import { agoLabel, errorTitle, peopleLabel, shortList, SOURCE_OPTIONS, sourceLabel, timesLabel, versionOptions } from '../../lib/errorPanelFormat'

type Filter = [days: number, source: ErrorSource | '', version: string]
const load = (key: string): Promise<ErrorGroupsReport> => getErrorGroups(...(JSON.parse(key) as Filter))

function GroupCard({ group: g, now, onOpen }: { group: ErrorGroup; now: number; onOpen: () => void }) {
  return (
    <FactCard
      title={errorTitle(g.kind, g.message)}
      detail={`${shortList(g.versions)} · ${shortList(g.systems)}`}
      tags={g.new_in_version ? <Tag label="Novo nesta versão" tone="warning" /> : null}
      facts={[
        { label: 'Origem', value: sourceLabel(g.source) },
        { label: 'Vezes', value: timesLabel(g.count) },
        { label: 'Pessoas', value: peopleLabel(g.users) },
        { label: 'Primeira vez', value: agoLabel(g.first_seen, now) },
        { label: 'Última vez', value: agoLabel(g.last_seen, now) }
      ]}
      onPress={onOpen}
    />
  )
}

/** Aba Erros: os erros do app agrupados (desktop, web, Electron, Android e servidor); tocar abre o grupo. */
export function ErrorsTab({ days }: { days: number }) {
  const router = useRouter()
  const now = useNow(60_000)
  const [source, setSource] = useState<ErrorSource | ''>('')
  const [version, setVersion] = useState('')
  const { state, busy, reload } = useLoad(load, JSON.stringify([days, source, version]))
  const report = state.status === 'ready' ? state.data : null
  const versions = versionOptions(report?.versions ?? [], version).map((v) => ({ value: v, label: v }))
  // Cada origem tem as suas versões: trocar a origem zera a escolhida.
  const pickSource = (next: ErrorSource | ''): void => {
    setSource(next)
    setVersion('')
  }

  return (
    <ListPane
      items={report?.groups ?? []}
      keyOf={(g) => g.fingerprint}
      renderItem={(g) => <GroupCard group={g} now={now} onOpen={() => router.push(errorRoute(g.fingerprint, days))} />}
      header={
        <>
          <ChipsField legend="Origem" options={SOURCE_OPTIONS} selected={[source]} onToggle={pickSource} />
          <SelectField label="Versão" value={version} options={[{ value: '', label: 'Todas as versões' }, ...versions]} onChange={setVersion} />
        </>
      }
      empty={
        <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os erros." forbidden="Só os devs do Salinha veem esta página.">
          {() => <Notice>{source || version ? 'Nenhum erro com esses filtros no período.' : 'Nenhum erro no período.'}</Notice>}
        </LoadPane>
      }
      busy={busy}
      onReload={reload}
    />
  )
}
