import { copyText } from '../../../shared/lib/clipboard'
import Button from '../../../shared/ui/Button'
import { CopyIcon } from '../../../shared/ui/icons'

/** Um texto pronto para copiar numa linha: link, id, endereço. */
export default function CopyField({
  label,
  value,
  shown = value,
  copyLabel = 'Copiar'
}: {
  /** Nome para o leitor de tela. */
  label: string
  value: string
  /** O que aparece, quando não é o texto inteiro (um segredo). */
  shown?: string
  copyLabel?: string
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
      <code translate="no" className="min-w-0 flex-1 select-all break-all rounded bg-input px-3 py-2.5 font-mono text-ds-xs text-normal">
        {shown}
      </code>
      <Button variant="secondary" icon={CopyIcon} className="shrink-0" onClick={() => void copyText(value)}>
        {copyLabel}
      </Button>
    </div>
  )
}
