// Cópia do desktop (frontend/src/renderer/src/features/reports/lib/reportSubmit.ts): mantenha os dois iguais.
import { showToast } from '../../../shared/store/toastStore'
import { createReport, type ReportDestination } from '../api/reports'
import { reportErrorMessage, type ReportModalTarget, validateReportForm } from './reportMeta'

export interface ReportFormValues {
  destination: ReportDestination
  category: string
  details: string
}

/** Valida e envia a denúncia, mostrando toast de confirmação ao fechar a folha. */
export async function submitReportForm(
  target: ReportModalTarget,
  values: ReportFormValues,
  onSuccessClose: () => void
): Promise<string | null> {
  const invalid = validateReportForm(values)
  if (invalid) return invalid

  try {
    await createReport({
      target_type: target.kind,
      destination: values.destination,
      category: values.category,
      details: values.details.trim(),
      message_id: target.kind === 'message' ? target.messageId : undefined,
      reported_user_id: target.kind === 'profile' ? target.userId : undefined,
      server_id: target.serverId
    })
    showToast('Denúncia enviada. Obrigado por ajudar a manter a Salinha segura.')
    onSuccessClose()
    return null
  } catch (err) {
    return reportErrorMessage(err)
  }
}
