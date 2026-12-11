import { nextTab, type RankingTab } from '../lib/serverRanking'
import { RANKING_PANEL_ID } from './RankingShell'

const LABEL: Record<RankingTab, string> = { pessoas: 'Pessoas', servidores: 'Servidores' }
const TABS: RankingTab[] = ['pessoas', 'servidores']

export const tabId = (tab: RankingTab): string => `rank-aba-${tab}`

/** Abas Pessoas | Servidores, com setas, Home e End (padrão de tablist do WAI-ARIA). */
function RankingTabs({ tab, onChange }: { tab: RankingTab; onChange: (tab: RankingTab) => void }): React.JSX.Element {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const next = nextTab(tab, e.key)
    if (!next) return
    e.preventDefault()
    onChange(next)
    document.getElementById(tabId(next))?.focus()
  }
  return (
    <div role="tablist" aria-label="Tipo de rank" onKeyDown={onKeyDown} className="flex gap-1 rounded-lg bg-tertiary p-1">
      {TABS.map((t) => (
        <button
          key={t}
          id={tabId(t)}
          type="button"
          role="tab"
          aria-selected={t === tab}
          aria-controls={RANKING_PANEL_ID}
          tabIndex={t === tab ? 0 : -1}
          onClick={() => onChange(t)}
          className={`min-h-9 rounded-md px-3 text-ds-sm font-medium transition-colors focus-ring ${t === tab ? 'bg-accent text-strong' : 'text-muted hover:text-interactive-hover'}`}
        >
          {LABEL[t]}
        </button>
      ))}
    </div>
  )
}

export default RankingTabs
