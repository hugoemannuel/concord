import type { ServerArt } from '../../api/serverProfile'
import { resolveArt } from '../../lib/serverArt'
import ServerStripArt from '../ServerStripArt'

/** Como a barra de canais fica: a faixa fina com o banner do perfil. */
export default function LookPreview({ banner, serverName }: { banner: ServerArt; serverName: string }): React.JSX.Element {
  const art = resolveArt(banner)
  return (
    <div className="overflow-hidden rounded-lg border border-subtle bg-secondary">
      <div className="relative isolate flex h-14 items-center px-4 text-ds-md font-semibold text-strong">
        {art && <ServerStripArt art={art} />}
        <span className="truncate">{serverName}</span>
      </div>
      <div className="space-y-1.5 p-3" aria-hidden="true">
        <div className="h-2.5 w-3/5 rounded bg-fg/15" />
        <div className="h-2.5 w-4/5 rounded bg-fg/10" />
        <div className="h-2.5 w-2/5 rounded bg-fg/10" />
      </div>
    </div>
  )
}
