import { copyText } from '../../../shared/lib/clipboard'
import Button from '../../../shared/ui/Button'
import { CopyIcon } from '../../../shared/ui/icons'

/** Um link pronto para copiar, inteiro na tela (o nome fica no fim) e o botão. */
export default function LinkField({ label, link }: { label: string; link: string }): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <p className="min-w-0 flex-1 select-all break-all rounded-md bg-input px-3 py-2.5 font-mono text-ds-sm text-strong">{link}</p>
      <Button icon={CopyIcon} variant="secondary" className="shrink-0" onClick={() => void copyText(link)}>
        Copiar
      </Button>
    </div>
  )
}
