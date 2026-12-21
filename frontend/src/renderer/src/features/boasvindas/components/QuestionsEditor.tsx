import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import Input from '../../../shared/ui/Input'
import Switch from '../../../shared/ui/Switch'
import { PlusIcon, TrashIcon } from '../../../shared/ui/icons'
import type { ConfigOption, ConfigQuestion, RoleProblem } from '../api/boasVindas'
import { moveAt, newOption, newQuestion, removeAt, replaceAt } from '../lib/draft'
import { LIMITS } from '../lib/limits'
import ChipSelect, { type ChipItem } from './ChipSelect'
import { AddRow, RowControls } from './EditorRow'

/** Os cargos que as respostas podem dar e os que já não dão. */
export interface RoleChoices {
  /** Todos os cargos do servidor (para o nome dos já escolhidos). */
  all: ChipItem[]
  offerable: ChipItem[]
  problems: Record<string, RoleProblem>
}

const PROBLEM_TEXT: Record<RoleProblem, string> = {
  power: 'tem permissão de moderação ou administração, então não é mais dado. Tire-o para salvar.',
  hierarchy: 'não é mais dado, porque quem o pôs aqui não pode mais dar esse cargo.'
}

function OptionEditor({
  option,
  label,
  roles,
  canRemove,
  onChange,
  onRemove
}: {
  option: ConfigOption
  label: string
  roles: RoleChoices
  canRemove: boolean
  onChange: (option: ConfigOption) => void
  onRemove: () => void
}): React.JSX.Element {
  const chosen = option.role_ids.map((id) => {
    const role = roles.all.find((r) => r.id === id) ?? { id, name: 'Cargo apagado' }
    const problem = roles.problems[id]
    return problem ? { ...role, problem: PROBLEM_TEXT[problem] } : role
  })
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-subtle bg-fg/5 p-3">
      <div className="flex items-center gap-2">
        <Input
          aria-label={label}
          value={option.text}
          maxLength={LIMITS.option}
          placeholder="Resposta"
          onChange={(e) => onChange({ ...option, text: e.target.value })}
        />
        <IconButton icon={TrashIcon} label={`Apagar a ${label.toLowerCase()}`} variant="danger" disabled={!canRemove} onClick={onRemove} />
      </div>
      <ChipSelect
        label={`Cargos da ${label.toLowerCase()}`}
        placeholder="Dar um cargo (opcional)"
        chosen={chosen}
        options={roles.offerable}
        max={LIMITS.rolesPerOption}
        onAdd={(id) => onChange({ ...option, role_ids: [...option.role_ids, id] })}
        onRemove={(id) => onChange({ ...option, role_ids: option.role_ids.filter((r) => r !== id) })}
      />
    </li>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }): React.JSX.Element {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3">
      <span className="min-w-0 text-ds-sm text-normal">{label}</span>
      <Switch checked={checked} label={label} onChange={onChange} />
    </div>
  )
}

function QuestionEditor({
  question,
  number,
  roles,
  onChange,
  controls
}: {
  question: ConfigQuestion
  number: number
  roles: RoleChoices
  onChange: (question: ConfigQuestion) => void
  controls: React.ReactNode
}): React.JSX.Element {
  const { options } = question
  const setOptions = (next: ConfigOption[]): void => onChange({ ...question, options: next })
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-subtle p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-ds-sm font-semibold text-strong">Pergunta {number}</h4>
        {controls}
      </div>
      <Input
        aria-label={`Texto da pergunta ${number}`}
        value={question.text}
        maxLength={LIMITS.question}
        placeholder="Ex.: O que você joga?"
        onChange={(e) => onChange({ ...question, text: e.target.value })}
      />
      <Toggle label="Precisa responder" checked={question.required} onChange={(required) => onChange({ ...question, required })} />
      <Toggle label="Dá para escolher mais de uma" checked={question.multiple} onChange={(multiple) => onChange({ ...question, multiple })} />
      <ul className="flex flex-col gap-2">
        {options.map((o, i) => (
          <OptionEditor
            key={o.id}
            option={o}
            label={`Resposta ${i + 1} da pergunta ${number}`}
            roles={roles}
            canRemove={options.length > 1}
            onChange={(next) => setOptions(replaceAt(options, i, next))}
            onRemove={() => setOptions(removeAt(options, i))}
          />
        ))}
      </ul>
      <AddRow count={options.length} max={LIMITS.options}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={PlusIcon}
          disabled={options.length >= LIMITS.options}
          onClick={() => setOptions([...options, newOption()])}
        >
          Adicionar resposta
        </Button>
      </AddRow>
    </li>
  )
}

/** As perguntas, com as respostas e os cargos de cada uma. */
export default function QuestionsEditor({
  questions,
  roles,
  onChange
}: {
  questions: ConfigQuestion[]
  roles: RoleChoices
  onChange: (questions: ConfigQuestion[]) => void
}): React.JSX.Element {
  return (
    <>
      <ol className="flex flex-col gap-4">
        {questions.map((q, i) => (
          <QuestionEditor
            key={q.id}
            question={q}
            number={i + 1}
            roles={roles}
            onChange={(next) => onChange(replaceAt(questions, i, next))}
            controls={
              <RowControls
                name={`a pergunta ${i + 1}`}
                index={i}
                total={questions.length}
                onMove={(by) => onChange(moveAt(questions, i, by))}
                onRemove={() => onChange(removeAt(questions, i))}
              />
            }
          />
        ))}
      </ol>
      <AddRow count={questions.length} max={LIMITS.questions}>
        <Button
          type="button"
          variant="secondary"
          icon={PlusIcon}
          disabled={questions.length >= LIMITS.questions}
          onClick={() => onChange([...questions, newQuestion()])}
        >
          Adicionar pergunta
        </Button>
      </AddRow>
    </>
  )
}
