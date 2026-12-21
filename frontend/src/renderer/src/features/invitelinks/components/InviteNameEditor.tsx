import { useId, useState } from 'react'
import Button from '../../../shared/ui/Button'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { appInviteLink } from '../../servers/lib/appInviteLink'
import type { InviteName } from '../api/inviteLinks'
import { useInviteNameForm, type InviteNameForm } from '../hooks/useInviteName'
import { MAX_INVITE_NAME, type NameStatus } from '../lib/inviteName'
import LinkField from './LinkField'

const TONE: Record<NameStatus['tone'], string> = { muted: 'text-muted', success: 'text-success', danger: 'text-danger' }

/** "app-salinha.bhrx.com.br/convite/", sem o https: cabe no celular. */
const linkPrefix = (): string => appInviteLink('').replace(/^https?:\/\//, '')

function NameField({ form }: { form: InviteNameForm }): React.JSX.Element {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-secondary">
        Nome do link
      </label>
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <span aria-hidden="true" className="min-w-0 truncate font-mono text-ds-sm text-muted">
          {linkPrefix()}
        </span>
        <input
          id={id}
          type="text"
          value={form.draft}
          placeholder="nome-do-servidor"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={MAX_INVITE_NAME * 2}
          aria-describedby={`${id}-status`}
          onChange={(e) => form.type(e.target.value)}
          className="glass-input min-w-0 flex-1 font-mono"
        />
      </div>
      <p id={`${id}-status`} role="status" className={`min-h-5 text-ds-sm ${TONE[form.status.tone]}`}>
        {form.status.text}
      </p>
    </div>
  )
}

type Asking = 'save' | 'remove' | null

function LoseNameConfirm({ asking, current, form, onClose }: { asking: Asking; current: string; form: InviteNameForm; onClose: () => void }): React.JSX.Element {
  const saving = asking === 'save'
  return (
    <ConfirmModal
      open={asking !== null}
      title={saving ? 'Trocar o link próprio?' : 'Tirar o link próprio?'}
      confirmLabel={saving ? 'Trocar link' : 'Tirar link'}
      onConfirm={saving ? form.save : form.remove}
      onClose={onClose}
    >
      O link <b className="break-all text-strong">/convite/{current}</b> para de funcionar na hora, e qualquer outro servidor pode
      ficar com esse nome. Quem já está no servidor continua nele.
    </ConfirmModal>
  )
}

/** Escolher, trocar e tirar o link próprio do servidor (Gerenciar servidor). */
export default function InviteNameEditor({
  serverId,
  saved,
  onSaved
}: {
  serverId: string
  saved: InviteName
  onSaved: (name: InviteName) => void
}): React.JSX.Element {
  const form = useInviteNameForm(serverId, saved, onSaved)
  const [asking, setAsking] = useState<Asking>(null)
  return (
    <div className="flex flex-col gap-4">
      {saved.name && <LinkField label="Link próprio do servidor" link={appInviteLink(saved.name)} />}
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.status.canSave) return
          if (saved.name) setAsking('save')
          else void form.save()
        }}
      >
        <NameField form={form} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!form.status.canSave} loading={form.busy}>
            Salvar link
          </Button>
          {saved.name && (
            <Button type="button" variant="ghost" disabled={form.busy} onClick={() => setAsking('remove')}>
              Tirar link próprio
            </Button>
          )}
        </div>
      </form>
      <LoseNameConfirm asking={asking} current={saved.name} form={form} onClose={() => setAsking(null)} />
    </div>
  )
}
