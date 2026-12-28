import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { TextAreaField } from './Fields'

interface AskSheetProps {
  title: string
  /** Em que (ou em quem) a ação cai. */
  subject: string
  /** O que acontece. */
  text?: string
  submit: string
  tone?: 'danger' | 'primary'
  /** Pede um motivo antes; sem ele escrito, não envia. */
  note?: { label: string; placeholder?: string; max: number }
  /** Roda a ação; se estourar, a folha fica aberta com o recado. */
  onSubmit: (note: string) => Promise<unknown>
  errorText: (err: unknown) => string
  onClose: () => void
}

/** Confirmação de uma decisão do time, com o motivo quando alguém vai lê-lo. O erro fica na folha. */
export function AskSheet({ title, subject, text, submit, tone = 'danger', note, onSubmit, errorText, onClose }: AskSheetProps) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const send = async (): Promise<void> => {
    setBusy(true)
    setFailure(null)
    try {
      await onSubmit(reason.trim())
      onClose()
    } catch (err) {
      setFailure(errorText(err))
      setBusy(false)
    }
  }

  return (
    <ModalSheet title={title} onClose={busy ? undefined : onClose}>
      <Text style={styles.subject}>{subject}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {note ? <TextAreaField label={note.label} placeholder={note.placeholder} value={reason} max={note.max} onChange={setReason} /> : null}
      {failure ? (
        <Text accessibilityRole="alert" style={styles.failure}>
          {failure}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onClose} />
        <Button title={submit} variant={tone} loading={busy} disabled={note !== undefined && reason.trim() === ''} onPress={() => void send()} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  subject: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  failure: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
