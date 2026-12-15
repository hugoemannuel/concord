import Button from '../../../shared/ui/Button'
import { RefreshIcon } from '../../../shared/ui/icons'
import { isNotFound } from '../lib/notFound'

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
      <Button variant="ghost" size="md" icon={RefreshIcon} onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

/** Falha no detalhe: 404 diz que não existe (sem "tentar de novo"); o resto deixa tentar. */
export function DetailFailure({
  error,
  notFound,
  onRetry
}: {
  error: unknown
  /** "Conta não encontrada.", "Servidor não encontrado." */
  notFound: string
  onRetry: () => void
}): React.JSX.Element {
  if (isNotFound(error)) return <p className="text-ds-sm text-muted">{notFound}</p>
  return <LoadError onRetry={onRetry} />
}
