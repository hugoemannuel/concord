import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { usePurgeCount } from '../hooks/usePurgeCount'
import { usePurgeSession } from '../hooks/usePurgeSession'
import { usePurgeTargets } from '../hooks/usePurgeTargets'
import { RUNNING, failureText } from '../lib/purgeErrors'
import { INITIAL_FORM } from '../lib/purgeForm'
import { doneToast } from '../lib/purgeScope'
import { PurgeForm } from './PurgeForm'
import { PurgeProgressView } from './PurgeProgressView'

/** Apagar minhas mensagens: alcance, confirmação e progresso (docs/adr/0095). */
export function PurgeMessagesSheet({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recount, setRecount] = useState(0)
  const session = usePurgeSession((total) => {
    showToast(doneToast(total))
    onClose()
  })
  const targets = usePurgeTargets()
  const count = usePurgeCount(form.scope, session.view === 'form', recount)

  async function submit(): Promise<void> {
    setBusy(true)
    const failure = await session.start(form.scope, form.password)
    setBusy(false)
    setError(failure ? failureText(failure) : null)
    if (failure?.kind === 'empty') setRecount((n) => n + 1)
  }

  return (
    <ModalSheet title="Apagar minhas mensagens" onClose={busy ? undefined : onClose}>
      {session.view === 'progress' ? (
        <PurgeProgressView progress={session.progress} notice={error === RUNNING ? RUNNING : null} onClose={onClose} />
      ) : null}
      {session.view === 'form' ? (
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
      ) : null}
    </ModalSheet>
  )
}
