import { useRef, useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import { showToast } from '../../../shared/store/toastStore'
import { usePurgeCount } from '../hooks/usePurgeCount'
import { usePurgeSession } from '../hooks/usePurgeSession'
import { usePurgeTargets } from '../hooks/usePurgeTargets'
import { INITIAL_FORM } from '../lib/purgeForm'
import { RUNNING, failureText } from '../lib/purgeErrors'
import { doneToast, type PurgeScope } from '../lib/purgeScope'
import { removePurgedFromScreen } from '../store/purgeLocalActions'
import PurgeForm from './PurgeForm'
import PurgeProgressView from './PurgeProgressView'

/** Apagar minhas mensagens: alcance, confirmação e progresso (docs/adr/0095). */
export default function PurgeMessagesModal({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [form, setForm] = useState(INITIAL_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recount, setRecount] = useState(0)
  const started = useRef<PurgeScope | null>(null) // alcance pedido nesta janela
  const session = usePurgeSession((total) => {
    showToast.success(doneToast(total))
    removePurgedFromScreen(started.current)
    onClose()
  })
  const targets = usePurgeTargets()
  const count = usePurgeCount(form.scope, session.view === 'form', recount)

  const submit = async (): Promise<void> => {
    setBusy(true)
    const failure = await session.start(form.scope, form.password)
    if (!failure) started.current = form.scope
    setBusy(false)
    setError(failure ? failureText(failure) : null)
    if (failure?.kind === 'empty') setRecount((n) => n + 1)
  }

  return (
    <Modal open title="Apagar minhas mensagens" onClose={busy ? undefined : onClose}>
      {session.view === 'progress' && (
        <>
          {error === RUNNING && <p className="mb-3 text-ds-sm text-secondary">{RUNNING}</p>}
          <PurgeProgressView progress={session.progress} onClose={onClose} />
        </>
      )}
      {session.view === 'form' && (
        <PurgeForm
          state={{ ...form, count }}
          targets={targets}
          busy={busy}
          error={error}
          onChange={(next) => {
            setError(null)
            setForm(next)
          }}
          onSubmit={() => void submit()}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}
