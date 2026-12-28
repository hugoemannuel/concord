import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { MAX_REASON, type ConductDraft, type ReasonKind } from '../lib/conductForm'
import { ProofPicker } from './ProofPicker'

const KINDS: { kind: ReasonKind; title: string; hint: string }[] = [
  {
    kind: 'conduct',
    title: 'Má conduta',
    hint: 'Pede o motivo e provas. Fica registrado e aparece para a moderação de outro servidor quando essa pessoa pedir para entrar lá.'
  },
  {
    kind: 'other',
    title: 'Outro motivo',
    hint: 'Pessoa inativa, pedido da própria pessoa, limpeza. Não fica registrado para outros servidores.'
  }
]

interface ConductReasonFormProps {
  draft: ConductDraft
  onChange: (draft: ConductDraft) => void
  /** Outro motivo aceita texto (o banimento tem; a expulsão, não). */
  otherReason: boolean
  error: string | null
  onError: (message: string | null) => void
  disabled?: boolean
}

function KindOption({ option, checked, disabled, onPress }: { option: (typeof KINDS)[number]; checked: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={option.title} accessibilityHint={option.hint} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={onPress} style={[styles.option, checked && styles.checked]}>
      <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? colors.textBrand : colors.interactiveNormal} />
      <View style={styles.texts}>
        <Text style={styles.title}>{option.title}</Text>
        <Text style={styles.hint}>{option.hint}</Text>
      </View>
    </Pressable>
  )
}

/** O texto do motivo: obrigatório na má conduta, opcional no resto. */
function ReasonInput({ conduct, value, disabled, onChange }: { conduct: boolean; value: string; disabled: boolean; onChange: (reason: string) => void }) {
  const label = conduct ? 'O que aconteceu' : 'Motivo (opcional)'
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        maxLength={MAX_REASON}
        editable={!disabled}
        multiline
        placeholder={conduct ? 'Descreva a infração.' : 'Só quem gerencia o servidor vê o motivo.'}
        placeholderTextColor={colors.textFaint}
        style={styles.input}
      />
    </View>
  )
}

/**
 * O motivo de banir ou expulsar: Má conduta (texto e provas obrigatórios, vira
 * registro) ou Outro motivo (no banimento, o texto é opcional).
 */
export function ConductReasonForm({ draft, onChange, otherReason, error, onError, disabled = false }: ConductReasonFormProps) {
  const conduct = draft.kind === 'conduct'
  const showReason = conduct || (draft.kind === 'other' && otherReason)
  return (
    <View style={styles.form}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Motivo" style={styles.options}>
        <Text style={styles.label}>Motivo</Text>
        {KINDS.map((option) => (
          <KindOption
            key={option.kind}
            option={option}
            checked={draft.kind === option.kind}
            disabled={disabled}
            onPress={() => {
              onChange({ ...draft, kind: option.kind })
              onError(null)
            }}
          />
        ))}
      </View>
      {showReason ? <ReasonInput conduct={conduct} value={draft.reason} disabled={disabled} onChange={(reason) => onChange({ ...draft, reason })} /> : null}
      {conduct ? (
        <View style={styles.field}>
          <Text style={styles.label}>Provas</Text>
          <ProofPicker proofs={draft.proofs} onChange={(proofs) => onChange({ ...draft, proofs })} onError={onError} disabled={disabled} />
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  options: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  checked: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  field: { gap: spacing.xs },
  input: { minHeight: 80, textAlignVertical: 'top', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
