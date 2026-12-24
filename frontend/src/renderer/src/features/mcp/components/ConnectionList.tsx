import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { agoLabel } from '../../errorReports/lib/errorPanelFormat'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { permissionsLabel } from '../../oauth/lib/permissionLabels'
import type { Connection } from '../api/connections'

function Row({
  connection,
  now,
  onAsk
}: {
  connection: Connection
  now: number
  onAsk: () => void
}): React.JSX.Element {
  const { client_name: name, client_host: host, scopes, last_used_at } = connection
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-subtle bg-fg/3 p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="break-words text-ds-sm font-semibold text-strong">
          <bdi>{name}</bdi>
        </p>
        <p className={`break-all text-ds-sm ${host ? 'text-secondary' : 'text-warning'}`}>
          {host || 'Endereço não conferido'}
        </p>
        <p className="mt-1 text-ds-sm text-secondary">{permissionsLabel(scopes)}</p>
        <p className="text-ds-xs text-muted">Usada {agoLabel(last_used_at, now)}</p>
      </div>
      <Button variant="ghost" className="shrink-0" aria-label={`Desligar ${name}`} onClick={onAsk}>
        Desligar
      </Button>
    </li>
  )
}

/** As IAs ligadas à conta, com o desligar. */
export default function ConnectionList({
  connections,
  now,
  onDisconnect
}: {
  connections: Connection[]
  now: number
  onDisconnect: (id: string) => Promise<void>
}): React.JSX.Element {
  const [asking, setAsking] = useState<Connection | null>(null)
  if (connections.length === 0) {
    return (
      <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
        Nenhuma IA ligada ainda. Siga o passo a passo acima para ligar a primeira.
      </p>
    )
  }
  return (
    <>
      <ul className="flex flex-col gap-2">
        {connections.map((c) => (
          <Row key={c.id} connection={c} now={now} onAsk={() => setAsking(c)} />
        ))}
      </ul>
      <ConfirmModal
        open={asking !== null}
        title={`Desligar ${asking?.client_name}?`}
        confirmLabel="Desligar"
        onConfirm={async () => {
          if (asking) await onDisconnect(asking.id)
        }}
        onClose={() => setAsking(null)}
      >
        Ela perde o acesso à sua conta na hora. O que ela já fez continua como está. Para usar de
        novo, é só ligar outra vez.
      </ConfirmModal>
    </>
  )
}
