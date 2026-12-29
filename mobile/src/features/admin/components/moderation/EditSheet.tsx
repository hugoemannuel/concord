import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { EditForm } from '../../hooks/useEditForm'
import { MAX_REASON } from '../../lib/userActions'

/** O que toda folha de moderação recebe de quem a abriu. */
export interface EditSheetBase {
  /** Em quem (ou em que servidor) a mudança cai. */
  subject: string
  pending: boolean
  onClose: () => void
}

interface EditSheetProps extends EditSheetBase {
  title: string
  text?: string
  warning?: string
  submit: string
  tone?: 'danger' | 'primary'
  /** null: esta ação não leva motivo. */
  reasonLabel?: string | null
  /** Ainda falta algo para poder enviar (nada escolhido, nome que não confere). */
  locked?: boolean
  form: EditForm
  /** Os campos da ação, entre o texto e o motivo. */
  children?: ReactNode
}

/** Moldura das folhas de moderação: em quem cai, o que acontece, os campos, o motivo e o erro. Enquanto envia, não fecha. */
export function EditSheet({ title, subject, text, warning, submit, tone = 'primary', reasonLabel = 'Motivo (opcional)', locked = false, form, pending, onClose, children }: EditSheetProps) {
  return (
    <ModalSheet title={title} onClose={pending ? undefined : onClose}>
      <Text style={styles.subject}>{subject}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {warning ? <Text style={styles.warning}>{warning}</Text> : null}
      {children}
      {reasonLabel ? <Input label={reasonLabel} value={form.reason} maxLength={MAX_REASON} editable={!pending} onChangeText={form.setReason} /> : null}
      {form.error ? (
        <Text accessibilityRole="alert" style={styles.failure}>
          {form.error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={pending} onPress={onClose} />
        <Button title={submit} variant={tone} loading={pending} disabled={locked} onPress={() => void form.submit()} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  subject: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  warning: { color: colors.textWarning, fontSize: fontSize.sm, fontWeight: '600' },
  failure: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
