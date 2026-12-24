import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { saveExpressionEdit, type ExpressionEditValues } from '../lib/expressionEdit'
import type { ExpressionKind } from '../lib/expressionRules'

/** Edição em linha do nome (o NameEditForm do desktop) e, nos sons, do emoji. */
export function NameEditForm({ kind, initialName, initialEmoji, failMessage, save, onDone }: { kind: ExpressionKind; initialName: string; /** Só nos sons: mostra o campo do emoji (vazio tira). */ initialEmoji?: string; failMessage: string; save: (values: ExpressionEditValues) => Promise<unknown>; onDone: () => void }) {
  const [name, setName] = useState(initialName)
  const [emoji, setEmoji] = useState(initialEmoji ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const submit = async (): Promise<void> => {
    setSaving(true)
    const result = await saveExpressionEdit(kind, { name, emoji }, save, failMessage)
    if (result.toast) showToast(result.toast, 'error')
    if (result.done) return onDone()
    setError(result.error)
    setSaving(false)
  }
  return (
    <View style={styles.form}>
      <Input label="Nome" value={name} onChangeText={setName} error={error ?? undefined} maxLength={32} autoCapitalize="none" autoCorrect={false} autoFocus />
      {initialEmoji === undefined ? null : <Input label="Emoji" value={emoji} onChangeText={setEmoji} maxLength={16} autoCorrect={false} />}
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
