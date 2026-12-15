import { useEffect } from 'react'
import { nextTabIndex } from '../lib/tabKeys'

export interface TabBarItem {
  id: string
  label: string
}

/**
 * Barra de abas dos painéis (padrão "Tabs" do WAI-ARIA, ativação automática):
 * setas, Home e End trocam de aba; só a aba ativa entra no Tab. No celular rola
 * na horizontal (o anel de foco fica por dentro para não ser cortado).
 * `panelId` e `tabId` ligam cada aba ao painel (aria-controls, aria-labelledby).
 */
export function TabBar({
  tabs,
  active,
  onSelect,
  panelId,
  tabId,
  label
}: {
  tabs: TabBarItem[]
  active: string
  onSelect: (id: string) => void
  panelId: string
  tabId: (id: string) => string
  /** Nome do tablist para leitor de tela. */
  label: string
}): React.JSX.Element {
  // A aba ativa sempre à vista na barra (link direto para uma aba do fim, setas).
  useEffect(() => {
    document.getElementById(tabId(active))?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active, tabId])
  const select = (id: string): void => {
    onSelect(id)
    document.getElementById(tabId(id))?.focus()
  }
  const onKeyDown = (e: React.KeyboardEvent, index: number): void => {
    const next = nextTabIndex(index, e.key, tabs.length)
    if (next === null) return
    e.preventDefault()
    select(tabs[next].id)
  }
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex shrink-0 overflow-x-auto border-b border-subtle px-2"
    >
      {tabs.map((t, i) => (
        <button
          key={t.id}
          id={tabId(t.id)}
          type="button"
          role="tab"
          aria-selected={t.id === active}
          aria-controls={panelId}
          tabIndex={t.id === active ? 0 : -1}
          onClick={() => select(t.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={`focus-ring-inset flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap border-b-2 px-3 text-ds-sm font-medium transition-colors ${
            t.id === active
              ? 'border-brand text-strong'
              : 'border-transparent text-muted hover:text-normal'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
