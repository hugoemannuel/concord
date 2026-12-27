import { useEffect } from 'react'
import Button from '../../../shared/ui/Button'
import Fold from '../../../shared/ui/Fold'
import SectionHeader from '../../../shared/ui/SectionHeader'
import Spinner from '../../../shared/ui/Spinner'
import { CopyIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import { copyText } from '../../../shared/lib/clipboard'
import LinkField from '../../invitelinks/components/LinkField'
import type { Connection } from '../api/connections'
import { askPhrase } from '../lib/askPhrase'
import { useConnectionsStore } from '../store/connectionsStore'
import ConnectionList from './ConnectionList'
import SetupGuide from './SetupGuide'

interface ReadyProps {
  mcpUrl: string
  connections: Connection[]
  now: number
  onDisconnect: (id: string) => Promise<void>
}

/** A frase pronta: é tudo o que a maioria precisa. */
function AskBox({ mcpUrl }: { mcpUrl: string }): React.JSX.Element {
  const phrase = askPhrase(mcpUrl)
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-subtle bg-surface p-4">
      <p className="select-all whitespace-pre-line break-words text-ds-md text-strong">{phrase}</p>
      <Button
        icon={CopyIcon}
        size="lg"
        className="w-full sm:w-auto sm:self-start"
        onClick={() => void copyText(phrase)}
      >
        Copiar frase
      </Button>
    </div>
  )
}

function Ready({ mcpUrl, connections, now, onDisconnect }: ReadyProps): React.JSX.Element {
  return (
    <>
      <AskBox mcpUrl={mcpUrl} />
      {connections.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionHeader>IAs ligadas</SectionHeader>
          <ConnectionList connections={connections} now={now} onDisconnect={onDisconnect} />
        </section>
      )}
      <Fold title="Não conectou? Veja o passo a passo">
        <div className="flex flex-col gap-4 pt-2">
          <LinkField label="Endereço para a IA" link={mcpUrl} />
          <SetupGuide mcpUrl={mcpUrl} />
        </div>
      </Fold>
      <p className="text-ds-sm text-muted">
        Confira antes de deixar a IA apagar, expulsar ou enviar algo por você.
      </p>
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

/** A tela em cada estado (sem store). */
export function McpSectionView({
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
        Sua IA pode criar e configurar servidores para você. Copie a frase e mande para ela, no
        Claude, no ChatGPT ou em outra:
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

/** Configurações → IA (MCP): ligar uma IA à conta (docs/adr/0130). */
export default function McpSection(): React.JSX.Element {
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
    <McpSectionView
      status={status}
      mcpUrl={mcpUrl}
      connections={connections}
      now={now}
      onRetry={() => void load()}
      onDisconnect={disconnect}
    />
  )
}
