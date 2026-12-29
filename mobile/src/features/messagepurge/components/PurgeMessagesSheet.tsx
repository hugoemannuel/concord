import { useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { usePurgeCount } from '../hooks/usePurgeCount'
import { usePurgeSession } from '../hooks/usePurgeSession'
import { usePurgeTargets } from '../hooks/usePurgeTargets'
import { RUNNING, failureText } from '../lib/purgeErrors'
import { INITIAL_FORM } from '../lib/purgeForm'
import type { LocalPurge } from '../lib/purgeLocal'
import { doneToast } from '../lib/purgeScope'
import { localPurge, removePurgedFromScreen } from '../lib/removePurged'
import { PurgeForm } from './PurgeForm'
import { PurgeProgressView } from './PurgeProgressView'

/** Apagar minhas mensagens: alcance, confirmação e progresso (docs/adr/0095). */
export function PurgeMessagesSheet({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recount, setRecount] = useState(0)
  const started = useRef<LocalPurge | null>(null)
  const session = usePurgeSession((total) => {
    // De novo: o chat pode ter se recarregado com a limpeza no meio.
    removePurgedFromScreen(started.current)
    showToast(doneToast(total))
    onClose()
  })
  const targets = usePurgeTargets()
  const count = usePurgeCount(form.scope, session.view === 'form', recount)

  async function submit(): Promise<void> {
    setBusy(true)
    const purge = localPurge(form.scope)
    const failure = await session.start(form.scope, form.password)
    setBusy(false)
    if (!failure) {
      // Já no começo: quem fecha a janela com a limpeza rodando não vê mais o que vai sumir.
      started.current = purge
      removePurgedFromScreen(purge)
    }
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
