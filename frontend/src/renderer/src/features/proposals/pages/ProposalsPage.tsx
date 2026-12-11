import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DiamondIcon } from '../../../shared/ui/icons'
import ArchivedProposals from '../components/ArchivedProposals'
import { tabForKey, tabFromParam, type BoardTab } from '../lib/archive'
import Proposals from './Proposals'

const TABS: { id: BoardTab; label: string; param: string | null }[] = [
  { id: 'board', label: 'Quadro', param: null },
  { id: 'archived', label: 'Arquivadas', param: 'arquivadas' }
]

/**
 * Cabeçalho das propostas numa linha: título, abas "Quadro" e "Arquivadas" (a
 * escolha fica na URL: ?aba=arquivadas) e, à direita, as ações do quadro.
 */
function ProposalsPage(): React.JSX.Element {
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('aba'))
  // Onde o quadro põe as ações dele (mesma linha das abas).
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null)

  const select = (next: BoardTab): void => {
    const param = TABS.find((t) => t.id === next)?.param
    setParams(param ? { aba: param } : {}, { replace: true })
    document.getElementById(`proposals-tab-${next}`)?.focus()
  }

  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-primary">
      <header className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3 border-b border-subtle py-3 pl-16 pr-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-fg/5 text-brand">
            <DiamondIcon size={20} />
          </span>
          <h1 className="text-ds-lg font-bold text-strong">Propostas</h1>
        </div>
        <div
          role="tablist"
          aria-label="Propostas"
          className="flex items-center gap-1 rounded-lg bg-tertiary p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`proposals-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="proposals-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => {
                const next = tabForKey(tab, e.key)
                if (!next) return
                e.preventDefault()
                select(next)
              }}
              className={`focus-ring flex min-h-11 cursor-pointer items-center rounded-md px-3.5 text-ds-sm font-medium transition-colors sm:min-h-8 ${
                tab === t.id
                  ? 'bg-accent font-semibold text-strong'
                  : 'text-secondary hover:bg-hover hover:text-normal'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div ref={setActionsSlot} className="flex flex-wrap items-center gap-2 sm:ml-auto" />
      </header>
      <div id="proposals-panel" role="tabpanel" className="min-h-0 flex-1">
        {tab === 'archived' ? <ArchivedProposals /> : <Proposals actionsSlot={actionsSlot} />}
      </div>
    </div>
  )
}

export default ProposalsPage
