import { Pressable, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { CommandFormControls } from '../hooks/useCommandForm'
import { optionHint, pickerKind, type FieldDraft } from '../lib/commandForm'
import type { CommandOption } from '../lib/types'
import { FieldShell, fieldName, inputStyles } from './FieldShell'

interface OptionFieldProps {
  option: CommandOption
  value: FieldDraft
  error?: string
  controls: CommandFormControls
}

/** Sem mínimo declarado o número pode ser negativo: aí vai o teclado que tem o "-". */
export function keyboardOf(option: CommandOption): KeyboardTypeOptions {
  if (pickerKind(option) || (option.type !== 'integer' && option.type !== 'number')) return 'default'
  return option.type === 'integer' && (option.min ?? -1) >= 0 ? 'number-pad' : 'numeric'
}

const PLACEHOLDER = { choice: 'Escolha na lista…', user: 'Procure uma pessoa…', channel: 'Procure um canal…', role: 'Procure um cargo…' } as const

/** Texto, número ou a busca de uma lista (pessoa, canal, cargo, escolha). */
function TextField({ option, value, error, controls }: OptionFieldProps) {
  const kind = pickerKind(option)
  const plainText = option.type === 'string' && !kind
  return (
    <TextInput
      ref={controls.refs.register(option.name)}
      accessibilityLabel={fieldName(option.name, option.required)}
      accessibilityHint={optionHint(option)}
      value={value.text}
      placeholder={kind ? PLACEHOLDER[kind] : undefined}
      placeholderTextColor={colors.textFaint}
      keyboardType={keyboardOf(option)}
      autoCorrect={plainText}
      autoCapitalize={plainText ? 'sentences' : 'none'}
      returnKeyType="next"
      // O teclado continua aberto de um campo para o outro.
      submitBehavior="submit"
      onChangeText={(text) => controls.type(option, text)}
      onFocus={() => controls.onFocus(option)}
      // Já com o cursor e a lista fechada: tocar de novo a reabre.
      onPressIn={() => controls.onFocus(option)}
      onSubmitEditing={() => controls.onNext(option)}
      style={[inputStyles.input, error ? inputStyles.wrong : null]}
    />
  )
}

/** Sim ou não; tocar de novo no escolhido desfaz (a opção pode ficar em branco). */
function BooleanField({ option, value, controls }: OptionFieldProps) {
  return (
    <View accessibilityLabel={fieldName(option.name, option.required)} style={styles.answers}>
      {[true, false].map((answer) => {
        const on = value.value === answer
        const label = answer ? 'Sim' : 'Não'
        return (
          <Pressable
            key={label}
            accessibilityRole="radio"
            accessibilityLabel={`${option.name}: ${label}`}
            accessibilityState={{ checked: on }}
            onPress={() => controls.change(option, { text: '', value: on ? undefined : answer })}
            style={[styles.answer, on && styles.answerOn]}
          >
            <Text style={[styles.answerText, on && styles.answerTextOn]}>{label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Um campo do comando: rótulo, tipo, se é obrigatório, a explicação do bot e o erro. */
export function OptionField(p: OptionFieldProps) {
  const { option, error } = p
  return (
    <FieldShell label={option.name} required={option.required} help={[option.description, optionHint(option)].filter(Boolean).join(' · ')} error={error}>
      {option.type === 'boolean' ? <BooleanField {...p} /> : <TextField {...p} />}
    </FieldShell>
  )
}

const styles = StyleSheet.create({
  answers: { flexDirection: 'row', gap: spacing.sm },
  answer: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  answerOn: { borderColor: colors.brand, backgroundColor: colors.brand },
  answerText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  answerTextOn: { color: colors.white }
})
