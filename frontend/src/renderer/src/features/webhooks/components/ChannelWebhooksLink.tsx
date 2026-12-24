import Button from '../../../shared/ui/Button'
import type { Channel } from '../../servers/api/channels'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { Perm } from '../../servers/lib/permissions'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { webhookChannels } from '../lib/webhookView'
import { useWebhookFocusStore } from '../store/webhookFocusStore'

/** Atalho em "Editar canal" para os webhooks dele. */
export default function ChannelWebhooksLink({
  channel,
  onOpen
}: {
  channel: Channel
  onOpen: () => void
}): React.JSX.Element | null {
  const canManage = useServerAccess().can(Perm.MANAGE_SERVER)
  if (!canManage || webhookChannels([channel]).length === 0) return null
  const open = (): void => {
    onOpen()
    useWebhookFocusStore.getState().focus(channel.id)
    useServerSettingsStore.getState().openSettings('webhooks')
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-fg/3 p-3">
      <div className="min-w-0">
        <p className="text-ds-md font-medium text-strong">Webhooks</p>
        <p className="text-ds-sm text-muted">Deixe outros sites e programas escreverem neste canal.</p>
      </div>
      <Button type="button" variant="secondary" size="sm" className="shrink-0 max-sm:min-h-10" onClick={open}>
        Abrir
      </Button>
    </div>
  )
}
