import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { accountName } from '../../settings/lib/settingsNav'
import { ChipGroup, SubLabel } from '../../settings/components/profile/controls'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { TypingPhrase } from '../api/typingStyle'
import { TYPING_ANIMATIONS } from '../lib/typingAnimations'
import { CUSTOM_PHRASE, draftFrom, draftPhrase, sameDraft, type TypingStyleDraft } from '../lib/typingStyleDraft'
import { useTypingStyleStore } from '../store/typingStyleStore'
import TypingAnimation from './TypingAnimation'
import TypingLine from './TypingLine'

const CARD =
  'focus-ring flex min-h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-ds-xs font-medium transition-colors'
const cardState = (on: boolean): string =>
  on ? 'border-brand bg-brand/15 text-strong' : 'border-subtle bg-fg/5 text-secondary hover:bg-fg/10 hover:text-strong'

function AnimationGrid({ value, onPick }: { value: string; onPick: (id: string) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Animação" className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
      {TYPING_ANIMATIONS.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={value === a.id}
          onClick={() => onPick(a.id)}
          className={`${CARD} ${cardState(value === a.id)}`}
        >
          <TypingAnimation id={a.id} />
          <span className="max-w-full truncate">{a.label}</span>
        </button>
      ))}
    </div>
  )
}

export interface TypingStyleFormProps {
  /** Nome da pessoa na prévia. */
  name: string
  phrases: TypingPhrase[]
  maxText: number
  draft: TypingStyleDraft
  dirty: boolean
  saving: boolean
  error: string | null
  onChange: (patch: Partial<TypingStyleDraft>) => void
  onSave: () => void
}

/** A escolha da animação e da frase, com a prévia (sem dados: recebe tudo por props). */
export function TypingStyleForm(props: TypingStyleFormProps): React.JSX.Element {
  const { name, phrases, maxText, draft, dirty, saving, error, onChange, onSave } = props
  const options = [
    { id: '', label: 'está digitando' },
    ...phrases.map((p) => ({ id: p.id, label: p.text })),
    { id: CUSTOM_PHRASE, label: 'Escrever a minha' }
  ]
  const custom = draft.choice === CUSTOM_PHRASE
  return (
    <section aria-labelledby="digitando-titulo" className="flex min-w-0 flex-col gap-4">
      <div>
        <h3 id="digitando-titulo" className="text-ds-md font-semibold text-strong">
          Quando você digita
        </h3>
        <p className="mt-0.5 text-ds-sm text-muted">
          Escolha a animação e a frase que os outros veem enquanto você escreve. Vale em todos os seus aparelhos.
        </p>
      </div>

      <div className="flex h-11 min-w-0 items-center gap-1.5 rounded-lg border border-subtle bg-input px-3 text-ds-sm text-muted">
        <TypingLine names={[name]} style={{ animation: draft.animation, phrase: draftPhrase(draft, phrases) }} />
      </div>

      <div className="flex flex-col gap-2">
        <SubLabel>Animação</SubLabel>
        <AnimationGrid value={draft.animation} onPick={(animation) => onChange({ animation })} />
      </div>

      <div className="flex flex-col gap-2">
        <SubLabel>Frase</SubLabel>
        <ChipGroup
          label="Frase"
          options={options}
          value={draft.choice}
          onPick={(choice) => onChange({ choice })}
          className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        />
        {custom && (
          <div className="mt-1 flex flex-col gap-1">
            <Input
              label="Sua frase"
              value={draft.text}
              maxLength={maxText}
              placeholder="tá digitando do sofá"
              autoComplete="off"
              onChange={(e) => onChange({ text: e.target.value })}
            />
            <p className="flex justify-between gap-3 text-ds-xs text-muted">
              <span>Só texto, sem link, menção nem formatação. Seu nome aparece sempre antes.</span>
              <span className="shrink-0 tabular-nums">
                {[...draft.text].length}/{maxText}
              </span>
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" loading={saving} disabled={!dirty} onClick={onSave}>
          Salvar
        </Button>
        {error && (
          <p role="alert" className="text-ds-sm text-danger">
            Não deu para salvar: {error}
          </p>
        )}
      </div>
    </section>
  )
}

/** Configurações → Perfis: o "digitando" personalizado (docs/adr/0118). */
export default function TypingStylePicker(): React.JSX.Element | null {
  const { saved, draft, saving, error, load, change, save } = useTypingStyleStore()
  const name = useAuthStore((s) => accountName(s.user))
  useEffect(() => void load(), [load])
  if (!saved || !draft) return null
  return (
    <TypingStyleForm
      name={name}
      phrases={saved.phrases}
      maxText={saved.max_text}
      draft={draft}
      dirty={!sameDraft(draftFrom(saved), draft)}
      saving={saving}
      error={error}
      onChange={change}
      onSave={() => void save()}
    />
  )
}
