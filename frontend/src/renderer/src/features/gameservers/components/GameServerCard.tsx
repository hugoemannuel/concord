import Button from '../../../shared/ui/Button'
import { CopyIcon, GamepadIcon } from '../../../shared/ui/icons'
import type { GameServer } from '../lib/gameServers'

const LABEL = 'text-ds-xs font-semibold uppercase tracking-wide text-muted'

/** Um servidor: nome, versão, o endereço para copiar e a porta, se o jogo pedir. */
function GameServerCard({ server, onCopy }: { server: GameServer; onCopy(address: string): void }): React.JSX.Element {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-subtle bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-fg/5 text-brand">
          <GamepadIcon size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="break-words text-ds-md font-bold text-strong">{server.name}</h2>
          <p className="text-ds-xs text-muted">Versão {server.version}</p>
        </div>
      </div>
      <dl className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <dt className={LABEL}>Endereço</dt>
          <dd className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-fg/5 px-3 py-2 font-mono text-ds-sm text-strong">{server.address}</code>
            <Button
              variant="secondary"
              icon={CopyIcon}
              className="shrink-0"
              aria-label={`Copiar endereço do ${server.name}`}
              onClick={() => onCopy(server.address)}
            >
              Copiar
            </Button>
          </dd>
        </div>
        {server.port !== undefined && (
          <div className="flex flex-col gap-1.5">
            <dt className={LABEL}>Porta</dt>
            <dd className="font-mono text-ds-sm text-strong">{server.port}</dd>
          </div>
        )}
      </dl>
    </article>
  )
}

export default GameServerCard
