import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { Input } from '../../../../shared/ui/Input'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { ConfigOption, ConfigQuestion, RoleProblem } from '../../api/boasVindas'
import { moveAt, newOption, newQuestion, removeAt, replaceAt } from '../../lib/draft'
import { LIMITS } from '../../lib/limits'
import { AddRow, ChipSelect, RowControls, type ChipItem } from './editorParts'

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

function chosenRoles(ids: string[], roles: RoleChoices): ChipItem[] {
  return ids.map((id) => {
    const role = roles.all.find((r) => r.id === id)
    const problem = roles.problems[id]
    return { id, name: role?.name ?? 'Cargo apagado', ...(problem ? { problem: PROBLEM_TEXT[problem] } : {}) }
  })
}

interface OptionEditorProps {
  option: ConfigOption
  label: string
  roles: RoleChoices
  canRemove: boolean
  onChange: (option: ConfigOption) => void
  onRemove: () => void
}

function OptionEditor({ option, label, roles, canRemove, onChange, onRemove }: OptionEditorProps) {
  return (
    <View style={styles.option}>
      <View style={styles.line}>
        <View style={styles.grow}>
          <Input label={label} value={option.text} maxLength={LIMITS.option} placeholder="Resposta" onChangeText={(text) => onChange({ ...option, text })} />
        </View>
        {canRemove ? <IconButton icon="trash-outline" label={`Apagar a ${label.toLowerCase()}`} danger onPress={onRemove} /> : null}
      </View>
      <ChipSelect
        label={`Cargos da ${label.toLowerCase()}`}
        placeholder="Dar um cargo (opcional)"
        chosen={chosenRoles(option.role_ids, roles)}
        options={roles.offerable}
        max={LIMITS.rolesPerOption}
        onAdd={(id) => onChange({ ...option, role_ids: [...option.role_ids, id] })}
        onRemove={(id) => onChange({ ...option, role_ids: option.role_ids.filter((r) => r !== id) })}
      />
    </View>
  )
}

function QuestionEditor({ question, number, roles, onChange, controls }: { question: ConfigQuestion; number: number; roles: RoleChoices; onChange: (question: ConfigQuestion) => void; controls: ReactNode }) {
  const { options } = question
  const setOptions = (next: ConfigOption[]): void => onChange({ ...question, options: next })
  return (
    <View style={styles.question}>
      <View style={styles.line}>
        <Text accessibilityRole="header" style={styles.title}>
          Pergunta {number}
        </Text>
        {controls}
      </View>
      <Input label={`Texto da pergunta ${number}`} value={question.text} maxLength={LIMITS.question} placeholder="Ex.: O que você joga?" onChangeText={(text) => onChange({ ...question, text })} />
      <SwitchRow title="Precisa responder" value={question.required} onChange={(required) => onChange({ ...question, required })} />
      <SwitchRow title="Dá para escolher mais de uma" value={question.multiple} onChange={(multiple) => onChange({ ...question, multiple })} />
      {options.map((o, i) => (
        <OptionEditor key={o.id} option={o} label={`Resposta ${i + 1} da pergunta ${number}`} roles={roles} canRemove={options.length > 1} onChange={(next) => setOptions(replaceAt(options, i, next))} onRemove={() => setOptions(removeAt(options, i))} />
      ))}
      <AddRow title="Adicionar resposta" count={options.length} max={LIMITS.options} onAdd={() => setOptions([...options, newOption()])} />
    </View>
  )
}

/** As perguntas, com as respostas e os cargos de cada uma. */
export function QuestionsEditor({ questions, roles, onChange }: { questions: ConfigQuestion[]; roles: RoleChoices; onChange: (questions: ConfigQuestion[]) => void }) {
  return (
    <>
      {questions.map((q, i) => (
        <QuestionEditor
          key={q.id}
          question={q}
          number={i + 1}
          roles={roles}
          onChange={(next) => onChange(replaceAt(questions, i, next))}
          controls={<RowControls name={`a pergunta ${i + 1}`} index={i} total={questions.length} onMove={(by) => onChange(moveAt(questions, i, by))} onRemove={() => onChange(removeAt(questions, i))} />}
        />
      ))}
      <AddRow title="Adicionar pergunta" count={questions.length} max={LIMITS.questions} onAdd={() => onChange([...questions, newQuestion()])} />
    </>
  )
}

const styles = StyleSheet.create({
  question: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  title: { flex: 1, alignSelf: 'center', color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  option: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface }
})
