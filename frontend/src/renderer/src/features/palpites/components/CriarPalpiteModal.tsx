import { useState, type FormEvent } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import Modal from '../../../shared/ui/Modal'
import type { CallUserInfo } from '../../call/lib/callTypes'
import type { AutoMode, PalpiteMode } from '../api/palpites'
import type { NewPalpite } from '../hooks/usePalpitePanel'
import {
  autoGameLabel,
  defaultQuestion,
  HISTORY_RULES,
  isHistoryMode,
  palpiteFromForm,
  windowLabel
} from '../lib/palpites'

const DEFAULT_WINDOWS = [60, 180, 300, 600]
const DEFAULT_WINDOW = 180

interface Props {
  sharer: CallUserInfo
  /** Janelas aceitas pelo servidor (segundos); sem pontos carregados, as padrão. */
  windows?: number[]
  /** Os modos automáticos da live (ver autoModes); vazio, só o manual. */
  autoModes: AutoMode[]
  busy: boolean
  error: string | null
  onSubmit: (input: NewPalpite) => Promise<boolean>
  onClose: () => void
}

/** Marcado à mão e os automáticos que a live tem. */
const modeOptions = (auto: readonly AutoMode[]): { id: PalpiteMode; label: string }[] => [
  { id: 'manual', label: 'Marcado à mão' },
  ...auto.map((id) => ({ id, label: `Automático (${autoGameLabel(id)})` }))
]

const TFT_HINT = 'No TFT, a opção 1 ganha se terminar no top 4; senão, a opção 2.'

/**
 * No TFT, o que a opção 1 quer dizer (top 4); por histórico (Dota 2), as
 * regras do resultado; nos outros modos, nada.
 */
export function ModeHint({ mode }: { mode: PalpiteMode }): React.JSX.Element | null {
  const hint = mode === 'tft' ? TFT_HINT : isHistoryMode(mode) ? HISTORY_RULES : null
  if (!hint) return null
  return <p className="text-ds-xs text-muted">{hint}</p>
}

/** Escolha única em botões (aria-pressed), quebrando linha em tela estreita. */
function Choice<T extends string | number>({
  label,
  options,
  value,
  onPick
}: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onPick: (id: T) => void
}): React.JSX.Element {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-ds-sm font-medium text-secondary">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Button
            key={o.id}
            type="button"
            size="sm"
            variant={value === o.id ? 'primary' : 'secondary'}
            aria-pressed={value === o.id}
            onClick={() => onPick(o.id)}
          >
            {o.label}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}

/** O formulário: pergunta, duas opções, janela e (se der) os modos automáticos. */
export function CriarPalpiteForm({
  sharer,
  windows = DEFAULT_WINDOWS,
  autoModes,
  busy,
  error,
  onSubmit,
  onClose
}: Props): React.JSX.Element {
  const [question, setQuestion] = useState(() =>
    defaultQuestion(sharer.display_name || sharer.username)
  )
  const [a, setA] = useState('Ganha')
  const [b, setB] = useState('Perde')
  const [win, setWin] = useState(windows.includes(DEFAULT_WINDOW) ? DEFAULT_WINDOW : windows[0])
  const [mode, setMode] = useState<PalpiteMode>('manual')
  const [invalid, setInvalid] = useState<string | null>(null)

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const form = { question, a, b, mode, windowSeconds: win }
    const { problem, input } = palpiteFromForm(form, autoModes)
    setInvalid(problem)
    if (input && (await onSubmit(input))) onClose()
  }

  const shown = invalid ?? error
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} noValidate>
      <Input label="Pergunta" value={question} onChange={(e) => setQuestion(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Opção 1" value={a} onChange={(e) => setA(e.target.value)} />
        <Input label="Opção 2" value={b} onChange={(e) => setB(e.target.value)} />
      </div>
      <Choice
        label="Prazo para palpitar"
        options={windows.map((s) => ({ id: s, label: windowLabel(s) }))}
        value={win}
        onPick={setWin}
      />
      {autoModes.length > 0 && (
        <Choice label="Resultado" options={modeOptions(autoModes)} value={mode} onPick={setMode} />
      )}
      <ModeHint mode={mode} />
      {shown && (
        <p role="alert" className="text-ds-sm text-danger">
          {shown}
        </p>
      )}
      <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto sm:self-end">
        Abrir palpite
      </Button>
    </form>
  )
}

/** Abrir palpite sobre uma live. */
function CriarPalpiteModal(props: Props): React.JSX.Element {
  return (
    <Modal open title="Abrir palpite" onClose={props.onClose}>
      <CriarPalpiteForm {...props} />
    </Modal>
  )
}

export default CriarPalpiteModal
