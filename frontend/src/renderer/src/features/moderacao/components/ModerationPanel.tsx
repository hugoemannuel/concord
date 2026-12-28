import { useState } from 'react'
import type { ReportItem } from '../../reports/api/reports'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { BanIcon, BellIcon, ClockIcon, TrashIcon, UndoIcon } from '../../../shared/ui/icons'
import { reactivateAccount, reopenReport } from '../api/moderacao'
import { useReportCase } from '../hooks/useReportCase'
import { moderacaoError } from '../lib/errors'
import { actionLabels, ownerNote } from '../lib/target'
import { CleanForm, NoticeForm, SuspendForm, type ActionFormProps } from './actionForms'
import { BanForm } from './BanForm'
import CaseHistory from './CaseHistory'

type FormId = 'notice' | 'clean' | 'suspend' | 'ban'

const FORMS: Record<FormId, (props: ActionFormProps) => React.JSX.Element> = {
  notice: NoticeForm,
  clean: CleanForm,
  suspend: SuspendForm,
  ban: BanForm
}

/** Os botões de uma denúncia aberta. */
export function OpenActions({ report, onOpen }: { report: ReportItem; onOpen: (form: FormId) => void }): React.JSX.Element {
  const labels = actionLabels(report)
  const note = ownerNote(report)
  if (!report.reported_user_id) return <p className="text-ds-sm text-muted">{labels.gone}</p>
  return (
    <div className="flex flex-wrap gap-2">
      {note && <p className="w-full break-words text-ds-sm text-muted">{note}</p>}
      <Button size="sm" variant="contrast" icon={BellIcon} onClick={() => onOpen('notice')}>
        {report.notice_state ? 'Avisar de novo' : labels.notice}
      </Button>
      {report.target_type === 'profile' && (
        <Button size="sm" variant="ghost" icon={TrashIcon} onClick={() => onOpen('clean')}>
          Remover do perfil
        </Button>
      )}
      <Button size="sm" variant="ghost" icon={ClockIcon} onClick={() => onOpen('suspend')}>
        {labels.suspend}
      </Button>
      <Button size="sm" variant="ghost" icon={BanIcon} onClick={() => onOpen('ban')}>
        {labels.ban}
      </Button>
    </div>
  )
}

function ClosedActions({ report, busy, run }: Omit<ActionFormProps, 'onCancel'>): React.JSX.Element {
  const punished = Boolean(report.punishment)
  const undo = (): void =>
    punished
      ? run(() => reactivateAccount(report.id), 'Conta reativada. A denúncia voltou para “Em aberto”.')
      : run(() => reopenReport(report.id), 'Denúncia reaberta.')
  return (
    <Button size="sm" variant="ghost" icon={UndoIcon} loading={busy} className="self-end" onClick={undo}>
      {punished ? 'Reativar conta' : 'Reabrir'}
    </Button>
  )
}

/** Avisar, limpar o perfil, suspender e banir a partir da denúncia (ADR 0132). */
function ModerationPanel({ report, onChanged }: { report: ReportItem; onChanged: () => void }): React.JSX.Element {
  const [form, setForm] = useState<FormId | null>(null)
  const [busy, setBusy] = useState(false)
  const { data } = useReportCase(report, Boolean(report.has_history))

  const run: ActionFormProps['run'] = (action, done) => {
    setBusy(true)
    action()
      .then(() => {
        setForm(null)
        showToast.success(done)
        onChanged()
      })
      .catch((err: unknown) => showToast.error(moderacaoError(err)))
      .finally(() => setBusy(false))
  }

  const Form = form ? FORMS[form] : null
  const open = report.status === 'open'
  return (
    <div className="flex flex-col gap-4">
      {data && <CaseHistory events={data.events} />}
      {!open && <ClosedActions report={report} busy={busy} run={run} />}
      {open && !Form && <OpenActions report={report} onOpen={setForm} />}
      {open && Form && <Form report={report} busy={busy} onCancel={() => setForm(null)} run={run} />}
    </div>
  )
}

export default ModerationPanel
