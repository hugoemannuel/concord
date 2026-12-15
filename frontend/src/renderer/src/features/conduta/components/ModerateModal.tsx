import { useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import Button from '../../../shared/ui/Button'
import { ChevronRightIcon } from '../../../shared/ui/icons'
import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { reportConduct, type ConductAction } from '../api/conduta'
import { conductErrorMessage, emptyDraft, validateDraft, type ConductDraft } from '../lib/conductForm'
import { moderate } from '../lib/moderate'
import ConductReasonForm from './ConductReasonForm'

/** Quem vai ser banido ou expulso, e de onde. */
export interface ModerateTarget {
  serverId: string
  userId: string
  name: string
}

const TEXT = {
  ban: { title: 'Banir', confirm: 'Banir', busy: 'Banindo…', done: 'foi banido(a) do servidor.', fail: 'Não foi possível banir.' },
  kick: { title: 'Expulsar', confirm: 'Expulsar', busy: 'Expulsando…', done: 'foi expulso(a) do servidor.', fail: 'Não foi possível expulsar.' }
} as const

function Intro({ action, name }: { action: ConductAction; name: string }): React.JSX.Element {
  if (action === 'kick') {
    return (
      <p className="text-ds-sm leading-relaxed text-secondary">
        <b className="text-strong">{name}</b> sai do servidor, mas pode voltar com um novo convite. Para impedir que
        volte, use <b>Banir</b>.
      </p>
    )
  }
  return (
    <p className="text-ds-sm leading-relaxed text-secondary">
      <b className="text-strong">{name}</b> sai do servidor e não consegue voltar, nem por convite nem pelo código, até
      ser desbanido(a) em Configurações do servidor <ChevronRightIcon size={12} className="inline align-[-1px]" />{' '}
      Banimentos.
    </p>
  )
}

/** Banir ou expulsar com o motivo: Má conduta (registro com provas) ou Outro motivo. */
function ModerateModal({
  action,
  target,
  onClose
}: {
  action: ConductAction
  target: ModerateTarget | null
  onClose: () => void
}): React.JSX.Element | null {
  const [draft, setDraft] = useState<ConductDraft>(emptyDraft)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!target) return null
  const text = TEXT[action]

  const close = (): void => {
    if (busy) return
    setDraft(emptyDraft())
    setError(null)
    onClose()
  }

  const submit = async (): Promise<void> => {
    const check = validateDraft(draft)
    if (!check.ok) return setError(check.error)
    setBusy(true)
    try {
      const store = useServerStore.getState()
      await moderate(action, target, draft, {
        ban: store.banMember,
        kick: store.kickMember,
        report: reportConduct,
        removeMember: store.removeMember
      })
      showToast.success(`${target.name} ${text.done}`)
      setBusy(false)
      setDraft(emptyDraft())
      setError(null)
      onClose()
    } catch (err) {
      setBusy(false)
      setError(conductErrorMessage(err, text.fail))
    }
  }

  return (
    <Modal open title={`${text.title} ${target.name}`} onClose={close}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Intro action={action} name={target.name} />
        <ConductReasonForm
          draft={draft}
          onChange={setDraft}
          otherReason={action === 'ban'}
          error={error}
          onError={setError}
          disabled={busy}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" variant="danger" loading={busy} disabled={draft.kind === null}>
            {busy ? text.busy : text.confirm}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default ModerateModal
