import { useEffect, useState } from 'react'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { ListPane } from '../../../team/components/kit/ListPane'
import { Loading, Notice } from '../../../team/components/kit/LoadPane'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import { usePluginReviewStore } from '../../store/pluginReviewStore'
import { ReportCard } from './ReportCard'
import { ReviewCard } from './ReviewCard'
import { SearchAllPlugins } from './SearchAllPlugins'

type Tab = 'fila' | 'denuncias' | 'todos'

const counted = (label: string, count: number): string => (count > 0 ? `${label} (${count})` : label)

/** No lugar da lista vazia: carregando, falhou ou nada esperando. */
function QueueEmpty({ text }: { text: string }) {
  const { pending, failed, load } = usePluginReviewStore()
  if (failed) return <LoadFailed text="Não foi possível carregar a fila." onRetry={() => void load()} />
  return pending ? <Notice>{text}</Notice> : <Loading />
}

/** Área do time → Plugins: a fila da vitrine, as denúncias e a busca em todos. */
export function PluginReview() {
  const { pending, reports, busy, load } = usePluginReviewStore()
  const [tab, setTab] = useState<Tab>('fila')
  const [query, setQuery] = useState('')
  useEffect(() => void load(), [load])
  const pane = { busy, onReload: () => void load() }
  const find = (name: string): void => {
    setQuery(name)
    setTab('todos')
  }
  return (
    <>
      <TabStrip
        label="Plugins"
        tabs={[
          { id: 'fila', label: counted('Pedidos para a vitrine', pending?.length ?? 0) },
          { id: 'denuncias', label: counted('Denúncias', reports.length) },
          { id: 'todos', label: 'Todos os plugins' }
        ]}
        active={tab}
        onSelect={setTab}
      />
      {tab === 'fila' ? <ListPane {...pane} items={pending ?? []} keyOf={(p) => p.id} renderItem={(p) => <ReviewCard plugin={p} />} empty={<QueueEmpty text="Nada esperando você." />} /> : null}
      {tab === 'denuncias' ? <ListPane {...pane} items={reports} keyOf={(r) => r.id} renderItem={(r) => <ReportCard report={r} onFind={find} />} empty={<QueueEmpty text="Nenhuma denúncia em aberto." />} /> : null}
      {tab === 'todos' ? <SearchAllPlugins query={query} onQuery={setQuery} /> : null}
    </>
  )
}
