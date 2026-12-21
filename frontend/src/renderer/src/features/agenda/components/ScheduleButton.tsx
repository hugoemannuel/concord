import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import IconButton from '../../../shared/ui/IconButton'
import Modal from '../../../shared/ui/Modal'
import { ClockIcon } from '../../../shared/ui/icons'
import { showToast } from '../../../shared/store/toastStore'
import { useScheduledActions } from '../hooks/useAgendaActions'
import { SCHEDULED_PATH } from '../lib/alerts'
import { MAX_SCHEDULE_DAYS, scheduleTimes } from '../lib/quickTimes'
import { scheduleBlock, type ScheduleDraft } from '../lib/scheduleDraft'
import WhenPicker from './WhenPicker'

/**
 * "Enviar depois", no campo de mensagem. Só aparece com algo no campo. Com
 * arquivo fica desligado, e o toque diz por quê.
 */
export default function ScheduleButton({
  getDraft,
  text,
  hasFiles,
  onScheduled
}: {
  /** Lido na hora de agendar: os cargos do @ dependem do texto final. */
  getDraft: () => ScheduleDraft
  text: string
  hasFiles: boolean
  /** Agendou: o campo esvazia. */
  onScheduled: () => void
}): React.JSX.Element | null {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { busy, create } = useScheduledActions()
  const block = scheduleBlock({ text, hasFiles })
  if (!text.trim() && !hasFiles) return null

  const pick = async (at: Date): Promise<void> => {
    if (!(await create(getDraft(), at, () => void navigate(SCHEDULED_PATH)))) return
    setOpen(false)
    onScheduled()
  }

  return (
    <>
      <IconButton
        icon={ClockIcon}
        label="Enviar depois"
        title={block ?? 'Enviar depois'}
        aria-disabled={block !== null}
        className={`max-md:p-2 ${block ? 'opacity-50' : ''}`}
        onClick={() => (block ? showToast.info(block) : setOpen(true))}
      />
      <Modal open={open} title="Enviar depois" onClose={() => setOpen(false)}>
        <p className="mb-4 line-clamp-3 whitespace-pre-wrap break-words rounded-lg bg-fg/5 px-3 py-2 text-ds-sm text-normal">
          {text.trim()}
        </p>
        <WhenPicker
          times={scheduleTimes}
          maxDays={MAX_SCHEDULE_DAYS}
          confirmLabel="Agendar"
          busy={busy}
          onPick={(at) => void pick(at)}
        />
      </Modal>
    </>
  )
}
