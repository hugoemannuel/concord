import Button from '../../../shared/ui/Button'
import { CopyIcon } from '../../../shared/ui/icons'
import { copyText } from '../../../shared/lib/clipboard'

/** Comando ou arquivo pronto, com as quebras de linha, e o botão de copiar embaixo. */
export default function CopyBlock({ text }: { text: string }): React.JSX.Element {
  return (
    <div className="mt-2 rounded-lg bg-input p-3">
      <pre
        translate="no"
        className="whitespace-pre-wrap break-all font-mono text-ds-sm text-strong select-all"
      >
        {text}
      </pre>
      <Button
        icon={CopyIcon}
        variant="secondary"
        className="mt-3"
        onClick={() => void copyText(text)}
      >
        Copiar
      </Button>
    </div>
  )
}
