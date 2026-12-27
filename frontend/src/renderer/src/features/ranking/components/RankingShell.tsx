import type { ReactNode } from 'react'
import { CrownIcon } from '../../../shared/ui/icons'
import Button from '../../../shared/ui/Button'

export const RANKING_PANEL_ID = 'rank-painel'

interface ShellProps {
  /** As abas Pessoas | Servidores (no cabeçalho). */
  tabs?: ReactNode
  /** No canto do cabeçalho (em tela estreita desce para a linha de baixo). */
  action?: ReactNode
  /** Erro com dados antigos na tela: aviso no topo, sem trocar a lista. */
  staleError?: string | null
  onRetry: () => void
  footer?: ReactNode
  /** Com abas: o id da aba ativa, para o conteúdo virar o painel dela. */
  panelLabelledBy?: string
  children: ReactNode
}

/** Moldura da tela Rank global: cabeçalho, conteúdo rolável e faixa no pé. */
function RankingShell({ tabs, action, staleError, onRetry, footer, panelLabelledBy, children }: ShellProps): React.JSX.Element {
  return (
    <div className="flex h-full w-full overflow-hidden bg-primary backdrop-blur-2xl text-strong">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-subtle px-4 py-2">
          <CrownIcon className="h-5 w-5 text-warning" />
          <h1 className="text-ds-md font-semibold">Rank global</h1>
          {tabs}
          {action && <div className="ml-auto min-w-0">{action}</div>}
        </header>
        <main
          className="flex-1 overflow-y-auto p-4"
          {...(panelLabelledBy ? { id: RANKING_PANEL_ID, role: 'tabpanel', 'aria-labelledby': panelLabelledBy } : {})}
        >
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            {staleError && (
              <p className="flex flex-wrap items-center gap-2 text-ds-sm text-danger">
                {staleError}
                <Button variant="ghost" onClick={onRetry}>
                  Tentar de novo
                </Button>
              </p>
            )}
            {children}
          </div>
        </main>
        {footer}
      </div>
    </div>
  )
}

export default RankingShell
