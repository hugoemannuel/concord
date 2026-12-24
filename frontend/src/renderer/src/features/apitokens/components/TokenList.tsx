import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { expiryLabel } from '../../invitelinks/lib/inviteOptions'
import { permissionsLabel } from '../../oauth/lib/permissionLabels'
import type { PersonalToken } from '../api/tokens'
import { usedLabel } from '../lib/tokenDraft'

const dateLabel = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR')

function Expiry({ at, now }: { at: string | undefined; now: number }): React.JSX.Element {
  const expired = at !== undefined && Date.parse(at) <= now
  return <span className={expired ? 'text-danger' : ''}>{expiryLabel(at ?? null, now)}</span>
}

function Row({
  token,
  now,
  onAsk
}: {
  token: PersonalToken
  now: number
  onAsk: () => void
}): React.JSX.Element {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-subtle bg-fg/3 p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="break-words text-ds-sm font-semibold text-strong">{token.name}</p>
        <p className="mt-1 text-ds-sm text-secondary">{permissionsLabel(token.scopes)}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-ds-xs text-muted">
          <span>Criado em {dateLabel(token.created_at)}</span>
          <span>{usedLabel(token.last_used_at, now)}</span>
          <Expiry at={token.expires_at} now={now} />
        </p>
      </div>
      <Button
        variant="ghost"
        className="shrink-0"
        aria-label={`Apagar ${token.name}`}
        onClick={onAsk}
      >
        Apagar
      </Button>
    </li>
  )
}

/** Os tokens da conta, com o apagar. */
export default function TokenList({
  tokens,
  now,
  onRemove
}: {
  tokens: PersonalToken[]
  now: number
  onRemove: (id: string) => Promise<void>
}): React.JSX.Element {
  const [asking, setAsking] = useState<PersonalToken | null>(null)
  if (tokens.length === 0) {
    return (
      <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
        Nenhum token ainda.
      </p>
    )
  }
  return (
    <>
      <ul className="flex flex-col gap-2">
        {tokens.map((t) => (
          <Row key={t.id} token={t} now={now} onAsk={() => setAsking(t)} />
        ))}
      </ul>
      <ConfirmModal
        open={asking !== null}
        title={`Apagar ${asking?.name}?`}
        confirmLabel="Apagar token"
        onConfirm={async () => {
          if (asking) await onRemove(asking.id)
        }}
        onClose={() => setAsking(null)}
      >
        O que usa este token para de funcionar na hora. Não dá para desfazer.
      </ConfirmModal>
    </>
  )
}
