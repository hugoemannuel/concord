import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { CommandOption, OptionType } from '../../../botMessages/lib/types'
import type { Trigger } from '../../api/rules'
import { commandName } from '../../lib/draft'
import { joinWords } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import { CheckRow } from '../../../bots/components/CheckRow'
import { ChoiceField } from '../fields/ChoiceField'
import { TextField } from '../fields/TextField'

const TYPES: { value: OptionType; label: string }[] = [
  { value: 'string', label: 'Um texto' },
  { value: 'integer', label: 'Um número' },
  { value: 'user', label: 'Uma pessoa' },
  { value: 'channel', label: 'Um canal' },
  { value: 'role', label: 'Um cargo' },
  { value: 'boolean', label: 'Sim ou não' },
  { value: 'number', label: 'Um número com vírgula' }
]
const MAX_OPTIONS = 25

interface OptionEditorProps {
  option: CommandOption
  index: number
  errors: FieldErrors
  onChange: (option: CommandOption) => void
  onRemove: () => void
}

/** Uma pergunta do comando: o nome, o que a pessoa informa e a explicação. */
function OptionEditor({ option, index, errors, onChange, onRemove }: OptionEditorProps) {
  const at = `options[${index}]`
  // Escolhas, mínimo e máximo são do tipo antigo.
  const pickType = (type: string): void => onChange({ name: option.name, description: option.description, required: option.required, type: type as OptionType })
  return (
    <View style={styles.option}>
      <TextField label="Nome" value={option.name} maxLength={32} placeholder="ex.: premio" autoCapitalize="none" autoCorrect={false} error={errors[`${at}.name`]} onChange={(name) => onChange({ ...option, name: commandName(name) })} />
      <ChoiceField label="A pessoa informa" value={option.type} options={TYPES} onChange={pickType} />
      <TextField label="Explicação" value={option.description} maxLength={100} placeholder="ex.: O que a pessoa ganha" error={errors[`${at}.description`]} onChange={(description) => onChange({ ...option, description })} />
      {option.choices?.length ? <Text style={styles.hint}>A pessoa escolhe entre: {joinWords(option.choices.map((c) => c.name), 'ou')}.</Text> : null}
      <CheckRow label="É obrigatório preencher" checked={option.required ?? false} onToggle={() => onChange({ ...option, required: !option.required })} />
      <Button title={`Tirar a pergunta ${index + 1}`} variant="secondary" onPress={onRemove} />
    </View>
  )
}

interface CommandFieldsProps {
  trigger: Trigger
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}

/** /nome, o que ele faz e o que ele pergunta. */
export function CommandFields({ trigger, errors, onChange }: CommandFieldsProps) {
  const options = trigger.options ?? []
  const setOptions = (next: CommandOption[]): void => onChange({ ...trigger, options: next })
  return (
    <View style={styles.fields}>
      <TextField label="Comando" value={trigger.name ? `/${trigger.name}` : ''} maxLength={33} placeholder="/regras" autoCapitalize="none" autoCorrect={false} error={errors.name} onChange={(name) => onChange({ ...trigger, name: commandName(name) })} />
      <TextField label="O que ele faz" value={trigger.description ?? ''} maxLength={100} placeholder="ex.: Mostra as regras" hint="Aparece no menu de quem digita a barra." error={errors.description} onChange={(description) => onChange({ ...trigger, description })} />
      {options.map((o, i) => (
        <OptionEditor key={i} option={o} index={i} errors={errors} onChange={(next) => setOptions(options.map((old, n) => (n === i ? next : old)))} onRemove={() => setOptions(options.filter((_, n) => n !== i))} />
      ))}
      {options.length < MAX_OPTIONS ? <Button title="Perguntar algo a quem usa" variant="secondary" onPress={() => setOptions([...options, { name: '', description: '', type: 'string' }])} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  fields: { gap: spacing.md },
  option: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
