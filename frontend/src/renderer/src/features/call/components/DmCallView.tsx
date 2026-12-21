import { useCallStore } from '../store/callStore'
import { ChevronDownIcon } from '../../../shared/ui/icons'
import CallControlsDock from './CallControlsDock'
import CallStage from './CallStage'
import DmCallBar from './DmCallBar'
import { formatDuration, useElapsed } from '../lib/callUtils'
import useSpeaking from '../hooks/useSpeaking'

function DmCallView({ children }: { children?: React.ReactNode }): React.JSX.Element | null {
  const status = useCallStore((s) => s.status)
  const type = useCallStore((s) => s.type)
  const participants = useCallStore((s) => s.participants)
  const startedAt = useCallStore((s) => s.startedAt)

  // No store: a miniatura da transmissão expande a DM ao ser clicada.
  const minimized = useCallStore((s) => s.dmMinimized)
  const setMinimized = useCallStore((s) => s.setDmMinimized)

  const dmActive = type === 'dm' && status === 'active'
  const elapsed = useElapsed(dmActive ? startedAt : null)
  const speaking = useSpeaking()

  const peer = participants[0]
  if (type !== 'dm' || !peer) return null

  const connected = status === 'active'
  const statusLabel = connected ? formatDuration(elapsed) : 'Chamando...'

  if (minimized) {
    return (
      <>
        <DmCallBar peer={peer} speaking={speaking.has(peer.id)} statusLabel={statusLabel} />
        {children}
      </>
    )
  }

  // Tela cheia estilo Discord: tiles grandes + controles na parte inferior.
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="absolute right-4 top-3 z-10 flex items-center gap-2">
        <div
          className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
            connected
              ? 'border border-success/30 bg-success/15 text-success'
              : 'bg-fg/5 text-gray-300'
          }`}
        >
          {connected && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />}
          {statusLabel}
        </div>
        <button
          onClick={() => setMinimized(true)}
          aria-label="Minimizar chamada"
          title="Minimizar"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-fg/5 text-gray-300 transition-colors hover:bg-fg/10 hover:text-strong"
        >
          <ChevronDownIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <CallStage speaking={speaking} />
      </div>

      <CallControlsDock />
    </div>
  )
}

export default DmCallView
