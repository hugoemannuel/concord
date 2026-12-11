import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { saveExpressionEdit } from '../lib/expressionEdit'
import type { ExpressionKind } from '../lib/expressionRules'

/** Edição em linha do nome (o NameEditForm do desktop; os sons ainda não estão no app). */
export function NameEditForm({ kind, initialName, failMessage, save, onDone }: { kind: ExpressionKind; initialName: string; failMessage: string; save: (name: string) => Promise<unknown>; onDone: () => void }) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const submit = async (): Promise<void> => {
    setSaving(true)
    const result = await saveExpressionEdit(kind, { name, emoji: '' }, (values) => save(values.name), failMessage)
    if (result.toast) showToast(result.toast, 'error')
    if (result.done) return onDone()
    setError(result.error)
    setSaving(false)
  }
  return (
    <View style={styles.form}>
      <Input label="Nome" value={name} onChangeText={setName} error={error ?? undefined} maxLength={32} autoCapitalize="none" autoCorrect={false} autoFocus />
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onDone} disabled={saving} />
        <Button title="Salvar" onPress={() => void submit()} loading={saving} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
