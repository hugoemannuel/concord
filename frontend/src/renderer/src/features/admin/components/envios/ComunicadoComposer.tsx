import { useId } from 'react'
import Button from '../../../../shared/ui/Button'
import { CheckIcon, EnvelopeIcon } from '../../../../shared/ui/icons'
import type { AccountSearch } from '../../hooks/envios/useAccountSearch'
import type { ComunicadoDraftState } from '../../hooks/envios/useComunicadoDraft'
import { isTested, MAX_TEXT, sendBlocker, textProblem } from '../../lib/envios/comunicado'
import AudiencePicker from './AudiencePicker'

interface ComposerProps {
  draft: ComunicadoDraftState
  search: AccountSearch
  /** Quantas contas "todas" alcança; null enquanto carrega. */
  accounts: number | null
  busy: 'test' | 'send' | null
  /** Outro envio está em andamento (deste ou de outra pessoa do time). */
  sendingElsewhere: boolean
  onTest(): void
  onSend(): void
}

const STEP = 'text-ds-sm font-medium text-secondary'

function TestStatus({ text, testedText }: { text: string; testedText: string | null }): React.JSX.Element | null {
  if (testedText === null) return null
  if (isTested({ text, testedText })) {
    return (
      <p className="flex items-center gap-1.5 text-ds-sm text-success">
        <CheckIcon size={16} aria-hidden /> Chegou na sua DM. Confira lá como ficou.
      </p>
    )
  }
  return <p className="text-ds-sm text-warning">Você mudou o texto depois do teste: mande para você de novo.</p>
}

function sendLabel(audience: 'all' | 'list', accounts: number | null, picked: number): string {
  if (audience === 'list') {
    if (picked === 0) return 'Mandar para as pessoas escolhidas'
    return picked === 1 ? 'Mandar para 1 pessoa' : `Mandar para ${picked} pessoas`
  }
  return accounts === null ? 'Mandar para todas as contas' : `Mandar para todas as contas (${accounts})`
}

/** Escrever, mandar só para si e, só então, mandar de verdade. */
function ComunicadoComposer({ draft: state, search, accounts, busy, sendingElsewhere, onTest, onSend }: ComposerProps): React.JSX.Element {
  const textId = useId()
  const hintId = useId()
  const { draft } = state
  const problem = textProblem(draft.text)
  const blocker = sendingElsewhere ? 'Tem um envio em andamento. Espere terminar.' : sendBlocker(draft)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={textId} className={STEP}>
          1. Escreva o texto
        </label>
        <textarea
          id={textId}
          value={draft.text}
          rows={6}
          className="glass-input w-full resize-y"
          onChange={(e) => state.setText(e.target.value)}
        />
        <p className="text-right text-ds-xs text-muted">
          {[...draft.text.trim()].length.toLocaleString('pt-BR')} / {MAX_TEXT.toLocaleString('pt-BR')}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <p className={STEP}>2. Veja como fica na sua DM</p>
        <Button
          type="button"
          variant="secondary"
          icon={EnvelopeIcon}
          className="self-start"
          loading={busy === 'test'}
          disabled={problem !== null || busy !== null || sendingElsewhere}
          onClick={onTest}
        >
          Mandar só para mim
        </Button>
        <TestStatus text={draft.text} testedText={draft.testedText} />
      </div>
      <AudiencePicker
        audience={draft.audience}
        accounts={accounts}
        picked={draft.picked}
        search={search}
        onAudience={state.setAudience}
        onPick={state.pick}
        onUnpick={state.unpick}
      />
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          className="w-full sm:w-auto sm:self-start"
          loading={busy === 'send'}
          disabled={blocker !== null || busy !== null}
          aria-describedby={blocker ? hintId : undefined}
          onClick={onSend}
        >
          {sendLabel(draft.audience, accounts, draft.picked.length)}
        </Button>
        {blocker && (
          <p id={hintId} className="text-ds-sm text-muted">
            {blocker}
          </p>
        )}
      </div>
    </div>
  )
}

export default ComunicadoComposer
