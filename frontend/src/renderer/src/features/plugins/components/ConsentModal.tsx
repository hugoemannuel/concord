import type { ServerPlugin } from '../api/plugins'
import { missingPermissions } from '../lib/permissions'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import PermissionList from './PermissionList'
import { UnverifiedNotice } from './UnverifiedBadge'

/** O texto de cima: ligar pela primeira vez ou aceitar o que a versão nova pede. */
function intro(plugin: ServerPlugin): string {
  if (plugin.enabled) return 'O autor mudou o plugin e ele agora pede mais:'
  return `Feito por @${plugin.author_username}. Ligado, ele vai poder:`
}

/** Pergunta da pessoa antes de ligar um plugin (ou quando ele passa a pedir mais). */
export default function ConsentModal({
  plugin,
  onAnswer
}: {
  plugin: ServerPlugin
  onAnswer: (accepted: boolean) => void
}): React.JSX.Element {
  const asked = plugin.enabled ? missingPermissions(plugin) : plugin.permissions
  return (
    <Modal
      open
      title={plugin.enabled ? `${plugin.name} quer mais permissões` : `Ligar ${plugin.name}?`}
      onClose={() => onAnswer(false)}
    >
      <div className="flex flex-col gap-4">
        <UnverifiedNotice plugin={plugin} />
        <p className="text-ds-sm text-secondary">{intro(plugin)}</p>
        <PermissionList permissions={asked} />
        <p className="text-ds-xs text-muted">Ele nunca recebe sua senha nem seu e-mail.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => onAnswer(false)}>
            Agora não
          </Button>
          <Button onClick={() => onAnswer(true)}>{plugin.enabled ? 'Aceitar' : 'Ligar'}</Button>
        </div>
      </div>
    </Modal>
  )
}
