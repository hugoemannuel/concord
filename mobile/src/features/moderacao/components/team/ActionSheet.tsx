import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { ReportItem } from '../../../reports/api/reports'
import { accountLine } from '../../lib/accountLine'

/** O que toda ação da denúncia recebe do painel. */
export interface ActionFormProps {
  report: ReportItem
  busy: boolean
  /** O que deu errado ao enviar (fica na folha: o aviso do rodapé ficaria atrás dela). */
  failure: string | null
  onCancel: () => void
  /** Roda a ação; o painel fecha a folha se der certo. */
  run: (action: () => Promise<void>, done: string) => void
}

interface ActionSheetProps {
  form: ActionFormProps
  title: string
  hint: string
  submit: string
  danger?: boolean
  disabled?: boolean
  /** Problema no preenchimento. */
  error?: string | null
  onSubmit: () => void
  children: ReactNode
}

/** Folha de uma ação da denúncia: em quem ela cai, os campos, o que acontece e os botões. */
export function ActionSheet({ form, title, hint, submit, danger = false, disabled = false, error, onSubmit, children }: ActionSheetProps) {
  const { report, busy, failure, onCancel } = form
  const account = accountLine(report)
  const problem = error ?? failure
  return (
    <ModalSheet title={title} onClose={busy ? undefined : onCancel}>
      {account ? <Text style={styles.account}>Conta: {account}</Text> : null}
      {children}
      <Text style={styles.hint}>{hint}</Text>
      {problem ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {problem}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onCancel} />
        <Button title={submit} variant={danger ? 'danger' : 'contrast'} loading={busy} disabled={disabled} onPress={onSubmit} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  account: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
