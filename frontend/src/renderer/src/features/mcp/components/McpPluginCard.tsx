import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import Spinner from '../../../shared/ui/Spinner'
import { AlertCircleIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import LinkField from '../../invitelinks/components/LinkField'
import type { Connection } from '../api/connections'
import { useConnectionsStore } from '../store/connectionsStore'
import ConnectionList from './ConnectionList'
import SetupGuide from './SetupGuide'

interface ReadyProps {
  mcpUrl: string
  connections: Connection[]
  now: number
  onDisconnect: (id: string) => Promise<void>
}

function SafetyTip(): React.JSX.Element {
  return (
    <p className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-ds-sm leading-relaxed text-normal">
      <AlertCircleIcon size={20} className="mt-0.5 shrink-0 text-warning" />
      <span className="min-w-0">
        A IA pode ler o que outras pessoas escreveram, e uma mensagem pode tentar enganá-la. Confira
        antes de deixar que ela apague, expulse ou mande algo por você.
      </span>
    </p>
  )
}

function Ready({ mcpUrl, connections, now, onDisconnect }: ReadyProps): React.JSX.Element {
  return (
    <>
      <section className="flex flex-col gap-2">
        <SectionHeader>Endereço para a IA</SectionHeader>
        <LinkField label="Endereço para a IA" link={mcpUrl} />
      </section>
      <section className="flex flex-col gap-2">
        <SectionHeader>Como ligar</SectionHeader>
        <SetupGuide mcpUrl={mcpUrl} />
      </section>
      <section className="flex flex-col gap-2">
        <SectionHeader>IAs ligadas</SectionHeader>
        <ConnectionList connections={connections} now={now} onDisconnect={onDisconnect} />
      </section>
      <SafetyTip />
    </>
  )
}

function Failed({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert" className="text-ds-sm text-danger">
        Não deu para carregar. Confira a internet e tente de novo.
      </p>
      <Button variant="secondary" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

/** O cartão em cada estado (sem store). */
export function McpPluginCardView({
  status,
  onRetry,
  ...ready
}: ReadyProps & {
  status: 'loading' | 'ready' | 'error'
  onRetry: () => void
}): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p className="text-ds-sm leading-relaxed text-secondary">
        Ligue a sua conta a uma IA, como o Claude ou o ChatGPT, e peça para ela ler, responder e
        organizar a Salinha por você.
      </p>
      {status === 'loading' && (
        <p role="status" className="flex items-center gap-3 text-ds-sm text-secondary">
          <Spinner />
          Carregando…
        </p>
      )}
      {status === 'error' && <Failed onRetry={onRetry} />}
      {status === 'ready' && <Ready {...ready} />}
    </div>
  )
}

/** Plugin oficial "MCP da Salinha" (docs/adr/0135): o conteúdo do cartão, sem props. */
export default function McpPluginCard(): React.JSX.Element {
  const { status, mcpUrl, connections, load, refresh, disconnect } = useConnectionsStore()
  const now = useNow()

  useEffect(() => {
    void load()
    // A pessoa liga a IA em outra janela e volta: a lista já vem atualizada.
    const onFocus = (): void => void refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load, refresh])

  return (
    <McpPluginCardView
      status={status}
      mcpUrl={mcpUrl}
      connections={connections}
      now={now}
      onRetry={() => void load()}
      onDisconnect={disconnect}
    />
  )
}
