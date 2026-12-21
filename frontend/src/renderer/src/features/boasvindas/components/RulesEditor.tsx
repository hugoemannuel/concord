import Button from '../../../shared/ui/Button'
import { PlusIcon } from '../../../shared/ui/icons'
import { moveAt, removeAt, replaceAt } from '../lib/draft'
import { LIMITS } from '../lib/limits'
import { AddRow, RowControls } from './EditorRow'

/** As regras que a pessoa precisa aceitar, na ordem em que aparecem. */
export default function RulesEditor({ rules, onChange }: { rules: string[]; onChange: (rules: string[]) => void }): React.JSX.Element {
  return (
    <>
      <ol className="flex flex-col gap-3">
        {rules.map((rule, i) => (
          <li key={i} className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
            <textarea
              value={rule}
              rows={2}
              maxLength={LIMITS.rule}
              aria-label={`Regra ${i + 1}`}
              placeholder="Ex.: Respeite todo mundo."
              onChange={(e) => onChange(replaceAt(rules, i, e.target.value))}
              className="glass-input min-w-0 flex-1 resize-y"
            />
            <div className="flex justify-end">
              <RowControls
                name={`a regra ${i + 1}`}
                index={i}
                total={rules.length}
                onMove={(by) => onChange(moveAt(rules, i, by))}
                onRemove={() => onChange(removeAt(rules, i))}
              />
            </div>
          </li>
        ))}
      </ol>
      <AddRow count={rules.length} max={LIMITS.rules}>
        <Button
          type="button"
          variant="secondary"
          icon={PlusIcon}
          disabled={rules.length >= LIMITS.rules}
          onClick={() => onChange([...rules, ''])}
        >
          Adicionar regra
        </Button>
      </AddRow>
    </>
  )
}
