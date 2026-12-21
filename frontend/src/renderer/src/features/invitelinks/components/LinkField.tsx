import { copyText } from '../../../shared/lib/clipboard'
import Button from '../../../shared/ui/Button'
import { CopyIcon } from '../../../shared/ui/icons'

/** Um link pronto para copiar: o campo só de leitura e o botão. */
export default function LinkField({ label, link }: { label: string; link: string }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        aria-label={label}
        value={link}
        onFocus={(e) => e.currentTarget.select()}
        className="focus-ring h-10 min-w-0 flex-1 truncate rounded-md bg-input px-3 font-mono text-ds-sm text-strong"
      />
      <Button icon={CopyIcon} variant="secondary" onClick={() => void copyText(link)}>
        Copiar
      </Button>
    </div>
  )
}
