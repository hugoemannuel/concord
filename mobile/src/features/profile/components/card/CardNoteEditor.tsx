import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { NoteMusicRow } from '../../../noteMusic/components/NoteMusicRow'
import type { NoteMusic } from '../../../noteMusic/lib/noteMusic'
import type { NoteMusicTarget } from '../../../noteMusic/lib/target'
import { clearNoteAction, noteEditorState, sanitizeNoteInput, type NoteScope } from '../../lib/noteEditor'
import { MAX_STATUS_TEXT } from '../../lib/profileValidation'

export interface CardNoteEditorProps {
  initialNote: string
  music?: NoteMusic | null
  /** A música desta nota, com o texto digitado até agora. */
  musicTarget: (draft: string) => NoteMusicTarget
  scope: NoteScope
  onSave: (text: string) => Promise<boolean>
  onResetToGlobal?: () => Promise<boolean>
  onClose: () => void
}

/** Editor inline da nota dentro do cartão (100% da largura interna para não cortar). */
export function CardNoteEditor({ initialNote, music, musicTarget, scope, onSave, onResetToGlobal, onClose }: CardNoteEditorProps) {
  const [draft, setDraft] = useState(initialNote)
  const [busy, setBusy] = useState(false)
  const state = noteEditorState(draft, initialNote, scope)

  const submit = async (value: string): Promise<void> => {
    setBusy(true)
    const ok = await onSave(value)
    setBusy(false)
    if (ok) onClose()
  }

  const handleClear = (): void => {
    if (clearNoteAction(initialNote) === 'clear-draft') setDraft('')
    else void submit('')
  }

  const handleReset = async (): Promise<void> => {
    if (!onResetToGlobal) return
    setBusy(true)
    const ok = await onResetToGlobal()
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <View testID="card-note-editor" style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{state.title}</Text>
        <Text style={[styles.counter, state.overLimit && styles.counterError]}>
          {state.count}/{MAX_STATUS_TEXT}
        </Text>
      </View>

      <TextInput
        accessibilityLabel={state.title}
        value={draft}
        editable={!busy}
        autoFocus
        multiline
        placeholder="No que você está pensando?"
        placeholderTextColor={colors.textFaint}
        onChangeText={(text) => setDraft(sanitizeNoteInput(text))}
        style={[styles.input, state.overLimit && styles.inputError]}
      />

      {state.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {state.error}
        </Text>
      ) : null}

      <NoteMusicRow music={music} disabled={busy} target={musicTarget(draft)} onSaved={onClose} />

      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onClose} />
        {state.canClear ? (
          <Button title="Limpar" variant="secondary" disabled={busy} onPress={handleClear} />
        ) : null}
        <Button
          title="Salvar"
          loading={busy}
          disabled={!state.canSave}
          onPress={() => void submit(state.trimmed)}
        />
      </View>

      {state.canResetToGlobal && onResetToGlobal ? (
        <Button
          title="Usar nota global"
          variant="secondary"
          disabled={busy}
          onPress={() => void handleReset()}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgFloating
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '700' },
  counter: { color: colors.textMuted, fontSize: fontSize.xs },
  counterError: { color: colors.textDanger, fontWeight: '600' },
  input: {
    minHeight: Math.max(MIN_TOUCH, 56),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderNormal,
    backgroundColor: colors.bgInput,
    color: colors.textNormal,
    fontSize: fontSize.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: 'top'
  },
  inputError: { borderColor: colors.red },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.xs }
})
