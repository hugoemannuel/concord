import { useState } from 'react'
import { reportPlugin, type PluginReportReason } from '../api/review'
import { orToast } from '../lib/pluginErrors'
import { REPORT_REASONS } from '../lib/reportReasons'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'

/** Denunciar um plugin ao time da Salinha. */
export default function ReportPluginModal({
  plugin,
  onClose
}: {
  plugin: { id: string; name: string }
  onClose: () => void
}): React.JSX.Element {
  const [reason, setReason] = useState<PluginReportReason>('golpe')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)

  const send = async (): Promise<void> => {
    setSending(true)
    await orToast(async () => {
      await reportPlugin(plugin.id, reason, details)
      showToast.success('Denúncia enviada. O time da Salinha vai olhar.')
      onClose()
    })
    setSending(false)
  }

  return (
    <Modal open title={`Denunciar ${plugin.name}`} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-ds-sm text-secondary">O que há de errado?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-ds-sm text-normal">
              <input
                type="radio"
                name="motivo"
                checked={reason === r.id}
                onChange={() => setReason(r.id)}
                className="size-4 accent-brand"
              />
              {r.label}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1.5 text-ds-sm font-medium text-secondary">
          Detalhes (se quiser)
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={500}
            rows={3}
            className="glass-input resize-y"
          />
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="danger" loading={sending}>
            Denunciar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
