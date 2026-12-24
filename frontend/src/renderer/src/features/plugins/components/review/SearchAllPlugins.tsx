import { useCallback, useEffect, useState } from 'react'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { useDebouncedValue } from '../../../admin/hooks/useDebouncedValue'
import type { Plugin } from '../../api/plugins'
import { searchPlugins } from '../../api/review'
import { orToast } from '../../lib/pluginErrors'
import { usePluginReviewStore } from '../../store/pluginReviewStore'
import ReviewCard from './ReviewCard'

/** Todos os plugins, por nome ou @ do autor, para tirar do ar o que não está na fila. */
export default function SearchAllPlugins({
  query,
  onQuery
}: {
  query: string
  onQuery: (q: string) => void
}): React.JSX.Element {
  const [found, setFound] = useState<Plugin[]>([])
  const q = useDebouncedValue(query, 300)
  // Uma decisão na fila recarrega a fila; a busca acompanha.
  const pending = usePluginReviewStore((s) => s.pending)

  const search = useCallback((): (() => void) => {
    let current = true
    void orToast(() => searchPlugins(q)).then((list) => {
      if (current && list) setFound(list)
    })
    return () => {
      current = false
    }
  }, [q])
  useEffect(search, [search, pending])

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader as="h2">Todos os plugins</SectionHeader>
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Nome do plugin ou @ do autor"
        aria-label="Procurar plugin"
        className="glass-input"
      />
      {found.length === 0 ? (
        <p className="text-ds-sm text-muted">Nenhum plugin encontrado.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {found.map((p) => (
            <ReviewCard key={p.id} plugin={p} />
          ))}
        </ul>
      )}
    </section>
  )
}
