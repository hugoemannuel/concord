import ServerIcon from '../../../shared/ui/ServerIcon'
import type { ServerRef } from '../api/salinhas'

function SideBox({ server, tone }: { server: ServerRef | null; tone: 'a' | 'b' }): React.JSX.Element {
  const ring = tone === 'a' ? 'border-brand bg-brand/10' : 'border-success bg-success/10'
  if (!server) {
    return (
      <div className="flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 border-dashed border-strong p-3">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-fg/10 text-ds-md font-bold text-muted">
          ?
        </span>
        <span className="text-center text-ds-sm font-semibold text-muted">Quem aceita?</span>
      </div>
    )
  }
  return (
    <div className={`flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 p-3 ${ring}`}>
      <ServerIcon name={server.name} iconUrl={server.icon_url} size="lg" shape="xl" />
      <span className="w-full truncate text-center text-ds-sm font-semibold text-strong">{server.name}</span>
    </div>
  )
}

/** Os dois servidores do duelo, com o VS no meio. */
function DuelSides({ a, b }: { a: ServerRef; b: ServerRef | null }): React.JSX.Element {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
      <SideBox server={a} tone="a" />
      <span className="text-ds-xs font-bold text-muted">VS</span>
      <SideBox server={b} tone="b" />
    </div>
  )
}

export default DuelSides
