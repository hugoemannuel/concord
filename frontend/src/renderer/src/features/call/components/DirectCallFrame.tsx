import type { ReactNode } from 'react'
import { ChevronDownIcon } from '../../../shared/ui/icons'
import { useCallStore } from '../store/callStore'
import CallChatSplit from './CallChatSplit'
import CallControlsDock from './CallControlsDock'
import CallStage from './CallStage'

/**
 * A chamada por cima da conversa (DM ou grupo), estilo Discord: o palco e os controles, com
 * o chat embaixo se a pessoa puxar a divisória, ou só a barra quando minimizada.
 */
function DirectCallFrame({
  connected,
  statusLabel,
  speaking,
  bar,
  tools,
  children
}: {
  /** Já há alguém comigo (o selo fica verde). */
  connected: boolean
  /** Duração da chamada ou "Chamando...". */
  statusLabel: string
  speaking: Set<string>
  bar: ReactNode
  /** Botões ao lado do selo (ex.: chamar quem falta). */
  tools?: ReactNode
  children?: ReactNode
}): React.JSX.Element {
  // No store: a miniatura da transmissão expande a chamada ao ser clicada.
  const minimized = useCallStore((s) => s.dmMinimized)
  const setMinimized = useCallStore((s) => s.setDmMinimized)

  if (minimized) {
    return (
      <>
        {bar}
        {children}
      </>
    )
  }

  return (
    <CallChatSplit
      chat={children}
      call={
        <>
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
            {tools}
            <button
              onClick={() => setMinimized(true)}
              aria-label="Minimizar chamada"
              title="Minimizar"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-fg/5 text-gray-300 transition-colors hover:bg-fg/10 hover:text-strong"
            >
              <ChevronDownIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-1 items-center-safe justify-center overflow-y-auto px-4 pb-6 pt-14 sm:px-6">
            <CallStage speaking={speaking} />
          </div>

          <CallControlsDock />
        </>
      }
    />
  )
}

export default DirectCallFrame
