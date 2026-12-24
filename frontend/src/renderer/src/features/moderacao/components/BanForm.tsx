import { useState } from 'react'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { banAccount, type OwnedServer, type ServerAction } from '../api/moderacao'
import { useReportCase } from '../hooks/useReportCase'
import { banError, banInput, choiceOf, membersLabel, serversToDelete, withChoice, type BanDraft } from '../lib/banForm'
import { DEFAULT_REASON, MAX_REASON } from '../lib/rules'
import type { ActionFormProps } from './actionForms'
import { ActionForm, SelectField, TextAreaField } from './fields'

const actionsFor = (server: OwnedServer): { value: ServerAction; label: string }[] => [
  { value: 'manter', label: 'Manter como está' },
  ...(server.candidates.length > 0 ? [{ value: 'passar' as const, label: 'Passar para outro membro' }] : []),
  { value: 'apagar', label: 'Apagar o servidor' }
]

function ServerRow({
  server,
  draft,
  onChange
}: {
  server: OwnedServer
  draft: BanDraft
  onChange: (draft: BanDraft) => void
}): React.JSX.Element {
  const choice = choiceOf(draft, server.id)
  return (
    <li className="flex flex-col gap-2 border-b border-subtle pb-4 last:border-0 last:pb-0">
      <p className="text-ds-xs text-muted">{membersLabel(server.members)}</p>
      <SelectField
        label={server.name}
        value={choice.action}
        options={actionsFor(server)}
        onChange={(action) => onChange(withChoice(draft, server.id, { action }))}
      />
      {choice.action === 'passar' && (
        <SelectField
          label="Novo dono"
          value={choice.owner}
          options={[
            { value: '', label: 'Escolha um membro' },
            ...server.candidates.map((c) => ({ value: c.id, label: c.admin ? `${c.name} (administra o servidor)` : c.name }))
          ]}
          onChange={(owner) => onChange(withChoice(draft, server.id, { owner }))}
        />
      )}
    </li>
  )
}

function ServersField({
  servers,
  draft,
  onChange
}: {
  servers: OwnedServer[]
  draft: BanDraft
  onChange: (draft: BanDraft) => void
}): React.JSX.Element | null {
  if (servers.length === 0) return null
  const gone = serversToDelete(draft, servers)
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-2 text-ds-sm font-medium text-normal">Servidores que a pessoa criou</legend>
      <ul className="flex flex-col gap-4 rounded-md border border-subtle p-3">
        {servers.map((s) => (
          <ServerRow key={s.id} server={s} draft={draft} onChange={onChange} />
        ))}
      </ul>
      {gone.length > 0 && (
        <label className="flex min-h-10 cursor-pointer items-start gap-2 text-ds-sm text-danger">
          <input
            type="checkbox"
            checked={draft.confirmed}
            className="focus-ring mt-1"
            onChange={(e) => onChange({ ...draft, confirmed: e.target.checked })}
          />
          <span className="min-w-0 break-words">
            Apagar de vez: {gone.map((s) => s.name).join(', ')}. Canais e mensagens somem para todos e não voltam.
          </span>
        </label>
      )}
    </fieldset>
  )
}

/** Banir pede a lista de servidores: sem ela, não dá para decidir o destino. */
export function BanForm({ report, busy, onCancel, run }: ActionFormProps): React.JSX.Element {
  const { data, failed } = useReportCase(report, true)
  const [draft, setDraft] = useState<BanDraft>({ reason: DEFAULT_REASON, choices: {}, confirmed: false })
  const [error, setError] = useState<string | null>(null)
  const servers = data?.servers ?? []
  const change = (next: BanDraft): void => {
    setDraft(next)
    setError(null)
  }
  const submit = (): void => {
    const problem = banError(draft, servers)
    setError(problem)
    if (!problem) run(() => banAccount(report.id, banInput(draft, servers)), 'Conta banida.')
  }
  return (
    <ActionForm
      title="Banir da Salinha"
      hint="Sem data para voltar. Ela sai de todos os aparelhos, o perfil some para os outros e o e-mail não cria conta nova. Se o e-mail estiver confirmado, ela recebe um e-mail com o motivo. O time pode reativar a conta, mas servidor apagado não volta e servidor passado fica com o novo dono."
      submit="Banir conta"
      danger
      busy={busy}
      disabled={!data}
      error={failed ? 'Não foi possível carregar os servidores da pessoa. Feche e tente de novo.' : error}
      onCancel={onCancel}
      onSubmit={submit}
    >
      <TextAreaField
        label="Motivo que a pessoa vai ler"
        value={draft.reason}
        max={MAX_REASON}
        onChange={(reason) => change({ ...draft, reason })}
      />
      {!data && !failed ? <PersonListSkeleton count={2} /> : <ServersField servers={servers} draft={draft} onChange={change} />}
    </ActionForm>
  )
}
