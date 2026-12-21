import { useId, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { ClockIcon } from '../../../shared/ui/icons'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { appInviteLink } from '../../servers/lib/appInviteLink'
import type { InviteLink, InviteLinkOptions } from '../api/inviteLinks'
import { useInviteLinks } from '../hooks/useInviteLinks'
import { DEFAULT_INVITE_OPTIONS, EXPIRY_OPTIONS, USES_OPTIONS } from '../lib/inviteOptions'
import ActiveInviteList from './ActiveInviteList'
import LinkField from './LinkField'
import LoadFailed from './LoadFailed'

function OptionSelect({
  label,
  value,
  options,
  onChange
}: {
  label: string
  value: number
  options: readonly { value: number; label: string }[]
  onChange: (value: number) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-1 basis-36 flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-secondary">
        {label}
      </label>
      <select id={id} value={value} className="glass-input" onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Validade, limite de usos e o botão de criar. */
export function TimedInviteForm({ onCreate }: { onCreate: (options: InviteLinkOptions) => Promise<unknown> }): React.JSX.Element {
  const [options, setOptions] = useState<InviteLinkOptions>(DEFAULT_INVITE_OPTIONS)
  const [creating, setCreating] = useState(false)
  const create = async (): Promise<void> => {
    setCreating(true)
    await onCreate(options)
    setCreating(false)
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <OptionSelect
          label="Vence em"
          value={options.expires_in}
          options={EXPIRY_OPTIONS}
          onChange={(expires_in) => setOptions((o) => ({ ...o, expires_in }))}
        />
        <OptionSelect
          label="Limite de usos"
          value={options.max_uses}
          options={USES_OPTIONS}
          onChange={(max_uses) => setOptions((o) => ({ ...o, max_uses }))}
        />
      </div>
      <Button loading={creating} onClick={() => void create()}>
        Criar link
      </Button>
    </div>
  )
}

/** O formulário, o link que acabou de sair e os meus que ainda valem. */
export function TimedInvitePanel({ serverId }: { serverId: string }): React.JSX.Element {
  const { links, failed, now, reload, create, revoke } = useInviteLinks(serverId, true)
  // Mostrado direto, sem depender da lista: ela filtra pelo relógio do aparelho.
  const [created, setCreated] = useState<InviteLink | null>(null)
  const revokeAndHide = async (linkId: string): Promise<void> => {
    if ((await revoke(linkId)) && created?.id === linkId) setCreated(null)
  }
  return (
    <>
      <TimedInviteForm onCreate={(options) => create(options).then((link) => link && setCreated(link))} />
      {created && <LinkField label="Link com validade" link={appInviteLink(created.code)} />}
      {failed && <LoadFailed text="Não foi possível carregar os seus links ativos." onRetry={reload} />}
      {links && links.length > 0 && (
        <div className="flex flex-col gap-2">
          <SectionHeader as="h4" count={links.length}>
            Seus links ativos
          </SectionHeader>
          <ActiveInviteList links={links} now={now} showCreator={false} onRevoke={revokeAndHide} />
        </div>
      )}
    </>
  )
}

/** No modal de convidar: criar um link que vence ou tem limite de usos. Só abre quando pedem. */
export default function TimedInviteBox({ serverId }: { serverId: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <Button variant="ghost" icon={ClockIcon} className="w-full" onClick={() => setOpen(true)}>
        Criar link com validade
      </Button>
    )
  }
  return (
    <section aria-label="Link com validade" className="flex flex-col gap-3 rounded-lg border border-subtle bg-fg/5 p-4">
      <p className="text-ds-sm text-muted">Um link à parte, que para de funcionar sozinho. O link de cima continua valendo.</p>
      <TimedInvitePanel serverId={serverId} />
    </section>
  )
}
