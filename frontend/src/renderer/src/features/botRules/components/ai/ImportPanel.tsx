import { useState } from 'react'
import { copyText } from '../../../../shared/lib/clipboard'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon, CopyIcon } from '../../../../shared/ui/icons'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { validateRules, type BotRule, type RuleProblem } from '../../api/rules'
import { completeRule, correctionRequest, rulesIn } from '../../lib/aiAnswer'
import type { Places } from '../../lib/places'
import { saveErrorText } from '../../lib/problems'
import { planImport, withIds, type ImportMode, type RuleChange } from '../../lib/ruleDiff'
import RulePhrase from '../list/RulePhrase'

const KIND: Record<RuleChange['kind'], { label: string; color: string }> = {
  new: { label: 'Nova', color: 'bg-success/15 text-success' },
  changed: { label: 'Muda', color: 'bg-warning/15 text-warning' },
  removed: { label: 'Sai', color: 'bg-danger/15 text-danger' },
  same: { label: 'Igual', color: 'bg-fg/10 text-muted' }
}

const MODES = [
  { id: 'add', label: 'Juntar às que já tem' },
  { id: 'replace', label: 'Trocar todas' }
]

/** O que vai mudar, em frases, antes de salvar. */
function Changes({ changes, rules, places }: { changes: RuleChange[]; rules: BotRule[]; places: Places | null }): React.JSX.Element {
  return (
    <ul aria-label="O que vai mudar" className="flex flex-col gap-2">
      {changes.map(({ kind, rule }, i) => (
        <li key={i} className="flex min-w-0 items-start gap-2 rounded-lg border border-subtle bg-fg/3 p-3">
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-ds-xs font-semibold ${KIND[kind].color}`}>{KIND[kind].label}</span>
          <RulePhrase rule={rule} rules={rules} places={places} />
        </li>
      ))}
    </ul>
  )
}

/** Os erros do jeito que a IA entende, com o botão para levar de volta. */
function Problems({ problems }: { problems: RuleProblem[] }): React.JSX.Element {
  return (
    <div role="alert" className="flex min-w-0 flex-col gap-3 rounded-lg bg-danger/10 p-3">
      <p className="text-ds-sm text-normal">
        A resposta tem {problems.length === 1 ? 'um problema' : `${problems.length} problemas`}. Copie o recado abaixo e cole na mesma conversa com a
        IA: ela corrige e manda de novo.
      </p>
      <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto text-ds-xs text-normal">
        {problems.map((p, i) => (
          <li key={i} className="min-w-0 break-words">
            <code className="font-mono text-danger">{p.path}</code>: {p.message}
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" icon={CopyIcon} className="self-start max-sm:min-h-10" onClick={() => void copyText(correctionRequest(problems))}>
        Copiar o recado para a IA
      </Button>
    </div>
  )
}

type Checked = { incoming: BotRule[]; warnings: RuleProblem[] }

/** Colar o que a IA devolveu: confere, mostra o que muda e só então salva. */
export default function ImportPanel({
  botId,
  rules,
  places,
  onSave,
  onClose
}: {
  botId: string
  rules: BotRule[]
  places: Places | null
  onSave: (mode: ImportMode, incoming: BotRule[]) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<ImportMode>('add')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<RuleProblem[]>([])
  const [checked, setChecked] = useState<Checked | null>(null)
  const plan = checked && planImport(rules, checked.incoming, mode)

  const work = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(saveErrorText(err))
    } finally {
      setBusy(false)
    }
  }
  const check = (): Promise<void> =>
    work(async () => {
      setProblems([])
      const found = rulesIn(text)
      if (!found) {
        setError('Não achei as regras neste texto. Cole a resposta inteira da IA, com o bloco de código.')
        return
      }
      const report = await validateRules(botId, found)
      if (report.valid) setChecked({ incoming: withIds(found.map(completeRule), rules), warnings: report.warnings })
      else setProblems(report.errors)
    })

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Button variant="ghost" size="sm" icon={ArrowLeftIcon} className="self-start max-sm:min-h-10" onClick={onClose}>
        Voltar às regras
      </Button>
      {plan ? (
        <>
          <h3 className="text-ds-md font-semibold text-strong">Confira o que vai mudar</h3>
          {rules.length > 0 && (
            <ChipGroup
              label="O que fazer com as regras de agora"
              className="grid-cols-1 sm:grid-cols-2"
              options={MODES}
              value={mode}
              onPick={(id) => setMode(id as ImportMode)}
            />
          )}
          <Changes changes={plan.changes} rules={[...plan.rules, ...rules]} places={places} />
          {checked.warnings.map((w) => (
            <p key={w.path + w.message} className="rounded-lg bg-warning/10 px-3 py-2 text-ds-sm text-warning">
              {w.message[0].toUpperCase() + w.message.slice(1)}.
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} onClick={() => void work(() => onSave(mode, checked.incoming))}>
              Salvar no bot
            </Button>
            <Button variant="ghost" onClick={() => setChecked(null)}>
              Colar de novo
            </Button>
          </div>
        </>
      ) : (
        <>
          <label className="flex min-w-0 flex-col gap-1.5 text-ds-sm font-medium text-strong">
            Resposta da IA
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder="Cole aqui a resposta inteira. Pode ter texto em volta."
              className="glass-input resize-y font-mono"
            />
          </label>
          {problems.length > 0 && <Problems problems={problems} />}
          <Button loading={busy} disabled={!text.trim()} className="self-start" onClick={() => void check()}>
            Conferir
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-ds-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
