import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { PurgeTargets } from '../api/messagePurge'
import { canSubmit, selectWhere, type PurgeFormState } from '../lib/purgeForm'
import { SINCE_OPTIONS, WHERE_OPTIONS, confirmLabel, countLabel, countSentence } from '../lib/purgeScope'
import { ChoiceChips } from './ChoiceChips'
import { PurgeTargetPicker } from './PurgeTargetPicker'

export interface PurgeFormProps {
  state: PurgeFormState
  targets: PurgeTargets | null
  busy: boolean
  error: string | null
  onChange: (next: PurgeFormState) => void
  onSubmit: () => void
  onCancel: () => void
}

function CountNotice({ count }: { count: number | null }) {
  if (count === null) return null
  if (count === 0) return <Text style={styles.muted}>Nenhuma mensagem sua nesse alcance.</Text>
  return (
    <Text style={styles.count}>
      <Text style={styles.strong}>{countLabel(count)}</Text> {countSentence(count)}
    </Text>
  )
}

function TargetChoice({ state, targets, onChange }: Pick<PurgeFormProps, 'state' | 'targets' | 'onChange'>) {
  const { where } = state.scope
  if (!targets || (where !== 'dm' && where !== 'server')) return null
  return (
    <PurgeTargetPicker
      targets={where === 'dm' ? targets.dms : targets.servers}
      selected={state.scope.targetId}
      onSelect={(id) => onChange({ ...state, scope: { ...state.scope, targetId: id } })}
    />
  )
}

/** A escolha do alcance, a contagem e a confirmação (senha + caixa). */
export function PurgeForm(props: PurgeFormProps) {
  const { state, busy, error, onChange, onSubmit, onCancel } = props
  const set = (patch: Partial<PurgeFormState>): void => onChange({ ...state, ...patch })
  return (
    <View style={styles.body}>
      <Text style={styles.label}>Onde</Text>
      <ChoiceChips options={WHERE_OPTIONS} value={state.scope.where} onChange={(w) => set({ scope: selectWhere(state.scope, w) })} />
      <TargetChoice {...props} />
      <Text style={styles.label}>De quando</Text>
      <ChoiceChips options={SINCE_OPTIONS} value={state.scope.since} onChange={(since) => set({ scope: { ...state.scope, since } })} />
      <CountNotice count={state.count} />
      <Input label="Senha atual" value={state.password} onChangeText={(password) => set({ password })} secureTextEntry autoComplete="current-password" />
      <SwitchRow title="Entendo que não dá para desfazer." value={state.confirmed} onChange={(confirmed) => set({ confirmed })} />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title={confirmLabel(state.count ?? 0)} variant="danger" onPress={onSubmit} loading={busy} disabled={!canSubmit(state, busy)} />
        <Button title="Cancelar" variant="secondary" onPress={onCancel} disabled={busy} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600', marginTop: spacing.xs },
  count: { color: colors.textStrong, fontSize: fontSize.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(218, 55, 60, 0.12)' },
  strong: { fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { gap: spacing.sm, marginTop: spacing.sm }
})
