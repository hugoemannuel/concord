import Button from '../../../shared/ui/Button'

/** Não carregou: o que faltou e o "Tentar de novo". */
export default function LoadFailed({ text, onRetry }: { text: string; onRetry: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-ds-sm text-muted">{text}</p>
      <Button variant="ghost" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}
