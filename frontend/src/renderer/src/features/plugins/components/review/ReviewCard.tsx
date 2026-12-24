import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import type { Plugin } from '../../api/plugins'
import PermissionList from '../PermissionList'
import PluginHeading from '../PluginHeading'
import StatusBadge from '../StatusBadge'
import ReviewActions from './ReviewActions'
import ReviewCode from './ReviewCode'

/** A versão que o time precisa olhar: a que espera decisão ou, sem pedido, a última. */
const versionToSee = (p: Plugin): number => p.review_version ?? p.version

function versionText(p: Plugin): string {
  if (p.source === 'url') return `Página de fora: ${p.panel_url}`
  if (p.status === 'approved' && p.review_version !== null) {
    return `Versão ${p.review_version} quer entrar no lugar da ${p.live_version}, que está na vitrine.`
  }
  return `Versão ${versionToSee(p)}.`
}

/** Um plugin na revisão: a ficha, a página aberta isolada, o código e a decisão. */
export default function ReviewCard({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-subtle bg-surface p-4">
      <PluginHeading plugin={plugin}>
        <StatusBadge plugin={plugin} />
      </PluginHeading>
      <p className="break-all text-ds-sm text-secondary">{versionText(plugin)}</p>
      {/* Aberta, a versão mostra a lista dela, que pode ser outra. */}
      {!open && <PermissionList permissions={plugin.permissions} />}
      {plugin.review_note && <p className="break-words text-ds-xs text-muted">Último recado: {plugin.review_note}</p>}
      <Button variant="secondary" size="sm" className="self-start" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Fechar a página' : 'Ver a página e o código'}
      </Button>
      {open && <ReviewCode key={versionToSee(plugin)} plugin={plugin} version={versionToSee(plugin)} />}
      <ReviewActions plugin={plugin} />
    </li>
  )
}
