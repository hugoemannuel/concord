import { useState, type ComponentType } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { ReportItem } from '../../../reports/api/reports'
import { reactivateAccount, reopenReport } from '../../api/moderacao'
import { useReportCase } from '../../hooks/useReportCase'
import { accountLine } from '../../lib/accountLine'
import { moderacaoError } from '../../lib/errors'
import { actionLabels, ownerNote } from '../../lib/target'
import { CleanForm, NoticeForm, SuspendForm } from './actionForms'
import type { ActionFormProps } from './ActionSheet'
import { BanForm } from './BanForm'
import { CaseHistory } from './CaseHistory'

type FormId = 'notice' | 'clean' | 'suspend' | 'ban'

const FORMS: Record<FormId, ComponentType<ActionFormProps>> = {
  notice: NoticeForm,
  clean: CleanForm,
  suspend: SuspendForm,
  ban: BanForm
}

/** Os botões de uma denúncia aberta. */
function OpenActions({ report, onOpen }: { report: ReportItem; onOpen: (form: FormId) => void }) {
  const labels = actionLabels(report)
  const note = ownerNote(report)
  if (!report.reported_user_id) return <Text style={styles.muted}>{labels.gone}</Text>
  return (
    <View style={styles.actions}>
      {note ? <Text style={styles.muted}>{note}</Text> : null}
      <Button title={report.notice_state ? 'Avisar de novo' : labels.notice} variant="contrast" onPress={() => onOpen('notice')} />
      {report.target_type === 'profile' ? <Button title="Remover do perfil" variant="secondary" onPress={() => onOpen('clean')} /> : null}
      <Button title={labels.suspend} variant="secondary" onPress={() => onOpen('suspend')} />
      <Button title={labels.ban} variant="secondary" onPress={() => onOpen('ban')} />
    </View>
  )
}

type Send = (action: () => Promise<void>, done: string) => Promise<void>

/** Reativar a conta ou reabrir a denúncia, com confirmação (no celular o toque escapa fácil). */
function ClosedActions({ report, send }: { report: ReportItem; send: Send }) {
  const [asking, setAsking] = useState(false)
  const punished = Boolean(report.punishment)
  const account = accountLine(report)
  const undo = (): Promise<void> =>
    punished
      ? send(() => reactivateAccount(report.id), 'Conta reativada. A denúncia voltou para “Em aberto”.')
      : send(() => reopenReport(report.id), 'Denúncia reaberta.')
  return (
    <>
      <Button title={punished ? 'Reativar conta' : 'Reabrir'} variant="secondary" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet
          title={punished ? 'Reativar a conta?' : 'Reabrir a denúncia?'}
          confirmLabel={punished ? 'Reativar conta' : 'Reabrir'}
          tone="primary"
          onConfirm={undo}
          onClose={() => setAsking(false)}
        >
          {account ? `Conta: ${account}.\n\n` : ''}
          {punished ? 'A pessoa volta a conseguir entrar, e a denúncia volta para “Em aberto”.' : 'A denúncia volta para “Em aberto”.'}
        </ConfirmSheet>
      ) : null}
    </>
  )
}

/** Avisar, limpar o perfil, suspender e banir a partir da denúncia (ADR 0132). */
export function ModerationPanel({ report, onChanged }: { report: ReportItem; onChanged: () => void }) {
  const [form, setForm] = useState<FormId | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { data } = useReportCase(report, Boolean(report.has_history))

  const show = (next: FormId | null): void => {
    setFailure(null)
    setForm(next)
  }

  const send = async (action: () => Promise<void>, done: string): Promise<string | null> => {
    setBusy(true)
    try {
      await action()
      showToast(done)
      onChanged()
      return null
    } catch (err) {
      return moderacaoError(err)
    } finally {
      setBusy(false)
    }
  }

  const run = async (action: () => Promise<void>, done: string): Promise<void> => {
    const problem = await send(action, done)
    setFailure(problem)
    if (!problem) setForm(null)
  }

  const runClosed: Send = async (action, done) => {
    const problem = await send(action, done)
    if (problem) showToast(problem, 'error')
  }

  const Form = form ? FORMS[form] : null
  return (
    <View style={styles.panel}>
      {data ? <CaseHistory events={data.events} /> : null}
      {report.status === 'open' ? <OpenActions report={report} onOpen={show} /> : <ClosedActions report={report} send={runClosed} />}
      {Form ? <Form report={report} busy={busy} failure={failure} onCancel={() => show(null)} run={(action, done) => void run(action, done)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { gap: spacing.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  muted: { width: '100%', color: colors.textMuted, fontSize: fontSize.sm }
})
