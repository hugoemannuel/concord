import { useSettled } from '../../../bots/hooks/useSettled'
import { SearchField } from '../../../team/components/kit/Fields'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { searchPlugins } from '../../api/review'
import { ReviewCard } from './ReviewCard'

/** Todos os plugins, por nome ou @ do autor, para tirar do ar o que não está na fila. */
export function SearchAllPlugins({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const { state, busy, reload } = useLoad(searchPlugins, useSettled(query.trim()))
  return (
    <>
      <SearchField value={query} onChange={onQuery} placeholder="Nome do plugin ou @ do autor" />
      <ListPane
        items={state.status === 'ready' ? state.data : []}
        keyOf={(p) => p.id}
        renderItem={(p) => <ReviewCard plugin={p} onDecided={reload} />}
        empty={
          <LoadPane state={state} onRetry={reload}>
            {() => <Notice>Nenhum plugin encontrado.</Notice>}
          </LoadPane>
        }
        busy={busy}
        onReload={reload}
      />
    </>
  )
}
