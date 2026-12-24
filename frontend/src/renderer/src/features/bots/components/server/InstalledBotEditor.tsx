import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import Button from '../../../../shared/ui/Button'
import Modal from '../../../../shared/ui/Modal'
import PermissionSwitches from '../../../servers/components/PermissionSwitches'
import { useServerAccess } from '../../../servers/hooks/useServerAccess'
import { has } from '../../../servers/lib/permissions'
import { Toggle } from '../../../settings/components/Toggle'
import { installBot, type InstalledBot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'

/** O que o bot pode neste servidor, inclusive ler as mensagens. */
export default function InstalledBotEditor({
  serverId,
  item,
  onSaved,
  onClose
}: {
  serverId: string
  item: InstalledBot
  onSaved: (item: InstalledBot) => void
  onClose: () => void
}): React.JSX.Element {
  const { perms } = useServerAccess()
  const [value, setValue] = useState(item.permissions)
  const [reads, setReads] = useState(item.reads_messages)
  const { busy, run } = useBusy()
  const save = (): void =>
    void run(async () => {
      onSaved(await installBot(serverId, item.bot.id, { permissions: value, reads_messages: reads }))
      showToast.success('Permissões do bot salvas.')
      onClose()
    })

  return (
    <Modal open wide title={`Permissões de ${item.bot.name}`} onClose={busy ? undefined : onClose}>
      <div className="flex flex-col gap-6">
        <div className="rounded-lg border border-subtle bg-fg/3 p-4">
          {item.bot.reads_messages ? (
            <Toggle
              title="Ler todas as mensagens"
              description="Ligado, tudo que for escrito nos canais que ele enxerga vai para quem fez o bot. Desligado, ele recebe só os comandos e as mensagens que o mencionam."
              checked={reads}
              onChange={() => setReads(!reads)}
            />
          ) : (
            <p className="text-ds-sm text-muted">
              Este bot não lê as mensagens do servidor: recebe só os comandos e as mensagens que o mencionam.
            </p>
          )}
        </div>
        <PermissionSwitches value={value} onChange={setValue} canToggle={(bit) => has(perms, bit)} />
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-subtle bg-modal pt-4">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button loading={busy} onClick={save}>
            Salvar
          </Button>
        </div>
      </div>
    </Modal>
  )
}
