import Button from '../../../shared/ui/Button'
import { RefreshIcon } from '../../../shared/ui/icons'

/** "Carregando…" das abas do painel. */
export function Loading(): React.JSX.Element {
  return (
    <p role="status" className="text-ds-sm text-muted">
      Carregando…
    </p>
  )
}

/** Falhou ao buscar: diz e deixa tentar de novo. */
export function LoadError({
  onRetry,
  text = 'Não foi possível carregar.'
}: {
  onRetry: () => void
  text?: string
}): React.JSX.Element {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p className="text-ds-sm text-danger">{text}</p>
      <Button variant="ghost" size="sm" icon={RefreshIcon} onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}
