import { useId } from 'react'
import type { ConductDraft, ReasonKind } from '../lib/conductForm'
import { MAX_REASON } from '../lib/conductForm'
import ProofPicker from './ProofPicker'

const KINDS: { kind: ReasonKind; title: string; hint: string }[] = [
  {
    kind: 'conduct',
    title: 'Má conduta',
    hint: 'Pede o motivo e provas. Fica registrado e aparece para a moderação de outro servidor quando essa pessoa pedir para entrar lá.'
  },
  {
    kind: 'other',
    title: 'Outro motivo',
    hint: 'Pessoa inativa, pedido da própria pessoa, limpeza. Não fica registrado para outros servidores.'
  }
]

/**
 * O motivo de banir ou expulsar: Má conduta (texto e provas obrigatórios, vira
 * registro) ou Outro motivo (como sempre foi; no banimento, o texto é opcional).
 */
function ConductReasonForm({
  draft,
  onChange,
  otherReason,
  error,
  onError,
  disabled
}: {
  draft: ConductDraft
  onChange: (draft: ConductDraft) => void
  /** Outro motivo aceita texto (o banimento tem; a expulsão, não). */
  otherReason: boolean
  error: string | null
  onError: (message: string | null) => void
  disabled?: boolean
}): React.JSX.Element {
  const id = useId()
  const conduct = draft.kind === 'conduct'
  const showReason = conduct || (draft.kind === 'other' && otherReason)
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2" disabled={disabled}>
        <legend className="mb-2 text-ds-xs font-semibold text-secondary">Motivo</legend>
        {KINDS.map((k) => (
          <label
            key={k.kind}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${
              draft.kind === k.kind ? 'border-brand bg-brand/10' : 'border-subtle hover:bg-fg/5'
            }`}
          >
            <input
              type="radio"
              name={`${id}-kind`}
              value={k.kind}
              checked={draft.kind === k.kind}
              onChange={() => {
                onChange({ ...draft, kind: k.kind })
                onError(null)
              }}
              className="mt-1 size-4 shrink-0 cursor-pointer accent-brand"
            />
            <span className="min-w-0">
              <span className="block text-ds-sm font-semibold text-strong">{k.title}</span>
              <span className="block text-ds-xs text-muted">{k.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {showReason && (
        <div className="flex flex-col gap-1">
          <label className="text-ds-xs font-semibold text-secondary" htmlFor={`${id}-reason`}>
            {conduct ? 'O que aconteceu' : 'Motivo (opcional)'}
          </label>
          <textarea
            id={`${id}-reason`}
            value={draft.reason}
            onChange={(e) => onChange({ ...draft, reason: e.target.value })}
            maxLength={MAX_REASON}
            rows={3}
            disabled={disabled}
            required={conduct}
            placeholder={conduct ? 'Descreva a infração.' : 'Só quem gerencia o servidor vê o motivo.'}
            className="glass-input w-full resize-none text-ds-sm"
          />
        </div>
      )}
      {conduct && (
        <div className="flex flex-col gap-1">
          <span className="text-ds-xs font-semibold text-secondary">Provas</span>
          <ProofPicker
            proofs={draft.proofs}
            onChange={(proofs) => onChange({ ...draft, proofs })}
            onError={onError}
            disabled={disabled}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-ds-xs text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export default ConductReasonForm
