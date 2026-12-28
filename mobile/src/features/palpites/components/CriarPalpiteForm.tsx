import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { CallUser } from '../../call/lib/callTypes'
import type { AutoMode, PalpiteMode } from '../api/palpites'
import type { NewPalpite } from '../hooks/usePalpitePanel'
import { autoGameLabel, defaultQuestion, historyHint, palpiteFromForm, windowLabel } from '../lib/palpites'
import { parte, Pill } from './partes'

const DEFAULT_WINDOWS = [60, 180, 300, 600]
const DEFAULT_WINDOW = 180
const TFT_HINT = 'No TFT, a opção 1 ganha se terminar no top 4; senão, a opção 2.'

interface Props {
  sharer: CallUser
  /** Janelas aceitas pelo servidor (segundos); sem pontos carregados, as padrão. */
  windows?: number[]
  /** Os modos automáticos da live (ver autoModes); vazio, só o manual. */
  autoModes: AutoMode[]
  busy: boolean
  error: string | null
  onSubmit: (input: NewPalpite) => Promise<boolean>
  /** Abriu, ou desistiu: volta para o painel. */
  onClose: () => void
}

/** Marcado à mão e os automáticos que a live tem. */
const modeOptions = (auto: readonly AutoMode[]): { id: PalpiteMode; label: string }[] => [
  { id: 'manual', label: 'Marcado à mão' },
  ...auto.map((id) => ({ id, label: `Automático (${autoGameLabel(id)})` }))
]

/** Escolha única em botões, quebrando linha em tela estreita. */
function Choice<T extends string | number>({ label, options, value, onPick }: { label: string; options: { id: T; label: string }[]; value: T; onPick: (id: T) => void }) {
  return (
    <View accessibilityLabel={label} style={parte.tight}>
      <Text style={parte.title}>{label}</Text>
      <View style={parte.row}>
        {options.map((o) => (
          <Pill key={o.id} label={o.label} selected={value === o.id} onPress={() => onPick(o.id)} />
        ))}
      </View>
    </View>
  )
}

/** Abrir palpite sobre uma live: pergunta, duas opções, prazo e (se der) os modos automáticos. */
export function CriarPalpiteForm({ sharer, windows = DEFAULT_WINDOWS, autoModes, busy, error, onSubmit, onClose }: Props) {
  const [question, setQuestion] = useState(() => defaultQuestion(sharer.display_name || sharer.username))
  const [a, setA] = useState('Ganha')
  const [b, setB] = useState('Perde')
  const [win, setWin] = useState(windows.includes(DEFAULT_WINDOW) ? DEFAULT_WINDOW : windows[0])
  const [mode, setMode] = useState<PalpiteMode>('manual')
  const [invalid, setInvalid] = useState<string | null>(null)
  const hint = mode === 'tft' ? TFT_HINT : historyHint(mode)
  const shown = invalid ?? error

  const submit = async (): Promise<void> => {
    const { problem, input } = palpiteFromForm({ question, a, b, mode, windowSeconds: win }, autoModes)
    setInvalid(problem)
    if (input && (await onSubmit(input))) onClose()
  }

  return (
    <View style={parte.stack}>
      <Input label="Pergunta" value={question} onChangeText={setQuestion} />
      <Input label="Opção 1" value={a} onChangeText={setA} />
      <Input label="Opção 2" value={b} onChangeText={setB} />
      <Choice label="Prazo para palpitar" options={windows.map((s) => ({ id: s, label: windowLabel(s) }))} value={win} onPick={setWin} />
      {autoModes.length > 0 ? <Choice label="Resultado" options={modeOptions(autoModes)} value={mode} onPick={setMode} /> : null}
      {hint ? <Text style={parte.muted}>{hint}</Text> : null}
      {shown ? (
        <Text accessibilityRole="alert" style={parte.error}>
          {shown}
        </Text>
      ) : null}
      <Button title="Abrir palpite" loading={busy} onPress={() => void submit()} />
      <Button title="Voltar" variant="secondary" disabled={busy} onPress={onClose} />
    </View>
  )
}
