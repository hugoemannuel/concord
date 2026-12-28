import { useMemo } from 'react'
import { AlertCircleIcon } from '../../../../shared/ui/icons'
import type { ServerTheme } from '../../api/serverProfile'
import { lookWarnings } from '../../lib/lookWarnings'

/** Avisa quando as cores escolhidas atrapalham a leitura; sem problema, não aparece nada. */
export default function LookWarnings({ theme }: { theme: ServerTheme }): React.JSX.Element {
  const warnings = useMemo(() => lookWarnings(theme), [theme])
  return (
    // Sempre montado: o leitor de tela só anuncia o que muda numa região que já existia.
    <div role="status" className="flex flex-col gap-2 empty:hidden">
      {warnings.map((text) => (
        <p key={text} className="flex items-start gap-2 rounded-lg border border-warning/20 bg-warning/10 p-2.5 text-ds-xs text-warning">
          <AlertCircleIcon size={16} className="shrink-0" />
          <span className="min-w-0">{text}</span>
        </p>
      ))}
    </div>
  )
}
