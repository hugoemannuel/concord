import type { Plugin } from '../api/plugins'
import { isUnverified } from '../lib/pluginStatus'

/** Selo do plugin guardado na Salinha que o time ainda não aprovou. */
export default function UnverifiedBadge({ plugin }: { plugin: Pick<Plugin, 'source' | 'status'> }): React.JSX.Element | null {
  if (!isUnverified(plugin)) return null
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-warning/15 px-2 py-0.5 text-ds-xxs font-semibold text-warning">
      Não verificado
    </span>
  )
}

/** O aviso que acompanha o selo antes de ligar ou instalar. */
export function UnverifiedNotice({ plugin }: { plugin: Pick<Plugin, 'source' | 'status'> }): React.JSX.Element | null {
  if (!isUnverified(plugin)) return null
  return (
    <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-ds-sm text-normal">
      O time da Salinha não conferiu este plugin. Use só se você confia em quem fez, e nunca escreva senha nele.
    </p>
  )
}
