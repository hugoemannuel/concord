import { copyText } from '../../../shared/lib/clipboard'
import IconButton from '../../../shared/ui/IconButton'
import { CopyIcon } from '../../../shared/ui/icons'

/** Código pronto para copiar, com o nome do arquivo em cima. */
export default function CodeBlock({
  title,
  code,
  shown = code
}: {
  title: string
  /** O que vai para a área de transferência. */
  code: string
  /** O que aparece, quando há algo a esconder. */
  shown?: string
}): React.JSX.Element {
  return (
    <figure className="min-w-0 overflow-hidden rounded-lg border border-subtle bg-input">
      <figcaption className="flex items-center justify-between gap-2 border-b border-subtle py-1 pl-3 pr-1">
        <span className="min-w-0 truncate font-mono text-ds-xs text-muted">{title}</span>
        <IconButton icon={CopyIcon} label={`Copiar ${title}`} onClick={() => void copyText(code)} />
      </figcaption>
      <pre
        translate="no"
        tabIndex={0}
        aria-label={title}
        className="focus-ring-inset max-h-72 overflow-auto px-3 py-2.5 font-mono text-ds-xs leading-relaxed text-normal"
      >
        {shown.trimEnd()}
      </pre>
    </figure>
  )
}
