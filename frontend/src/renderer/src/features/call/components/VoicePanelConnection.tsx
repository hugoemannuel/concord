import { useCallback, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../store/callStore'
import { useCallConnectionView } from '../hooks/useCallConnectionView'
import type { CallConnectionView } from '../lib/callConnection'
import { qualityTooltip } from '../lib/connectionQuality'
import { voicePanelHeading } from '../lib/voicePanel'
import { SignalIcon } from '../../../shared/ui/icons'
import { QualityBarsIcon } from './ConnectionQualityBars'
import ConnectionStatsPopover from './ConnectionStatsPopover'

// O estado da conexão no painel "Voz conectada": o título colorido (abre os
// detalhes) e o aviso de quando algo vai mal.

const TONE_TEXT: Record<CallConnectionView['tone'], string> = {
  ok: 'text-success',
  error: 'text-danger',
  pending: 'text-warning'
}

/** Barras de qualidade (só com a conexão boa e a qualidade conhecida) ou a antena. */
function useQuality(steady: boolean): { bars: React.JSX.Element | null; title: string | undefined } {
  const meId = useAuthStore((s) => s.user?.id)
  const myQuality = useCallStore((s) => (meId ? s.connectionQuality[meId] : undefined))
  const myDetails = useCallStore((s) => (meId ? s.qualityDetails[meId] : undefined))
  if (!steady || !myQuality || myQuality === 'unknown') return { bars: null, title: undefined }
  return {
    bars: <QualityBarsIcon quality={myQuality} className="h-4 w-4 shrink-0" />,
    title: qualityTooltip(myQuality, null, myDetails)
  }
}

/** "Voz conectada", "Conectando…": clicar abre os detalhes da conexão. */
export function ConnectionHeading(): React.JSX.Element {
  const status = useCallStore((s) => s.status)
  const callId = useCallStore((s) => s.callId)
  const connectionView = useCallConnectionView()
  const [connectionAnchor, setConnectionAnchor] = useState<{
    element: HTMLElement
    callId: string | null
  } | null>(null)
  const closeConnection = useCallback(() => setConnectionAnchor(null), [])

  const connected = status === 'active'
  const outgoing = status === 'outgoing'
  const heading = voicePanelHeading(status, connectionView.heading)
  const headingTone = outgoing ? TONE_TEXT.pending : TONE_TEXT[connectionView.tone]
  const { bars, title: qualityTitle } = useQuality(!outgoing && connectionView.tone === 'ok')
  // De outra call: não abre os detalhes desta.
  const open = connected && connectionAnchor?.callId === callId ? connectionAnchor : null

  return (
    <>
      <button
        type="button"
        disabled={!connected}
        aria-label={`Detalhes da conexão de voz: ${heading}${qualityTitle ? `. ${qualityTitle}` : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open !== null}
        title={qualityTitle}
        onClick={(event) => {
          const element = event.currentTarget
          setConnectionAnchor(open ? null : { element, callId })
        }}
        className={`flex max-w-full items-center gap-1.5 rounded text-left text-ds-md font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand ${connected ? 'cursor-pointer hover:underline' : ''} ${headingTone}`}
      >
        {bars ?? (
          <SignalIcon
            className={`h-4 w-4 shrink-0 ${connectionView.tone === 'pending' || outgoing ? 'animate-pulse' : ''}`}
          />
        )}
        <span className="truncate" aria-live="polite" data-testid="voice-panel-heading">
          {heading}
        </span>
      </button>
      {open && (
        <ConnectionStatsPopover key={callId} anchor={open.element} onClose={closeConnection} />
      )}
    </>
  )
}

/** O que está errado com a conexão e, se der, "Tentar de novo". */
export function ConnectionNotice(): React.JSX.Element | null {
  const outgoing = useCallStore((s) => s.status === 'outgoing')
  const retryConnection = useCallStore((s) => s.retryConnection)
  const endCall = useCallStore((s) => s.endCall)
  const connectionView = useCallConnectionView()
  if (outgoing || (connectionView.detail === null && !connectionView.offerRetry)) return null
  return (
    <div
      role={connectionView.tone === 'error' ? 'alert' : 'status'}
      className={`mt-1.5 rounded-md px-2 py-1.5 text-ds-xs ${
        connectionView.tone === 'error'
          ? 'bg-danger/12 text-normal'
          : 'bg-warning/10 text-normal'
      }`}
    >
      {connectionView.detail && <p>{connectionView.detail}</p>}
      {connectionView.offerRetry && (
        <div className="mt-1.5 flex gap-2">
          <button
            type="button"
            onClick={retryConnection}
            className="cursor-pointer rounded bg-fg/10 px-2 py-1 font-semibold text-strong outline-none hover:bg-fg/20 focus-visible:ring-2 focus-visible:ring-brand"
          >
            Tentar de novo
          </button>
          <button
            type="button"
            onClick={endCall}
            className="cursor-pointer rounded px-2 py-1 font-semibold text-secondary outline-none hover:bg-hover hover:text-strong focus-visible:ring-2 focus-visible:ring-brand"
          >
            Sair
          </button>
        </div>
      )}
    </div>
  )
}
