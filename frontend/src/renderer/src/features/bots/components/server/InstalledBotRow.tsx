import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { EyeIcon } from '../../../../shared/ui/icons'
import ConfirmModal from '../../../friends/components/ConfirmModal'
import { useServerStore } from '../../../servers/store/serverStore'
import { uninstallBot, type InstalledBot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { permissionSummary } from '../../lib/botPermissions'
import { installedLine } from '../../lib/installedView'
import BotHeading from '../BotHeading'
import InstalledBotEditor from './InstalledBotEditor'

/** Um bot instalado: quem pôs, o que pode, mudar e tirar. */
export default function InstalledBotRow({
  serverId,
  item,
  onSaved,
  onRemoved
}: {
  serverId: string
  item: InstalledBot
  onSaved: (item: InstalledBot) => void
  onRemoved: (botId: string) => void
}): React.JSX.Element {
  const members = useServerStore((s) => s.currentMembers)
  const [open, setOpen] = useState<'permissoes' | 'tirar' | null>(null)
  const close = (): void => setOpen(null)
  const remove = async (): Promise<void> => {
    if (await orToast(() => uninstallBot(serverId, item.bot.id))) onRemoved(item.bot.id)
  }

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-surface p-3">
      <BotHeading bot={item.bot} line={installedLine(item, members)} />
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 text-ds-xs text-muted">
          <p className="break-words">{permissionSummary(item.permissions)}</p>
          {item.reads_messages && (
            <p className="mt-1 flex items-center gap-1.5 text-warning">
              <EyeIcon size={16} className="shrink-0" /> Lê as mensagens dos canais que enxerga
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="secondary" className="max-sm:min-h-10" onClick={() => setOpen('permissoes')}>
            Permissões
          </Button>
          <Button size="sm" variant="ghost" className="text-danger! max-sm:min-h-10" onClick={() => setOpen('tirar')}>
            Tirar
          </Button>
        </div>
      </div>
      {open === 'permissoes' && (
        <InstalledBotEditor serverId={serverId} item={item} onSaved={onSaved} onClose={close} />
      )}
      <ConfirmModal
        open={open === 'tirar'}
        title={`Tirar ${item.bot.name}`}
        confirmLabel="Tirar do servidor"
        onClose={close}
        onConfirm={remove}
      >
        O bot sai do servidor e o cargo dele some junto. As mensagens que ele mandou continuam. Dá para adicionar de
        novo depois.
      </ConfirmModal>
    </li>
  )
}
