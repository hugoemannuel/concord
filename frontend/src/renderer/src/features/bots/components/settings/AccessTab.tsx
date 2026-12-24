import Button from '../../../../shared/ui/Button'
import { PlusIcon } from '../../../../shared/ui/icons'
import { appWebOrigin } from '../../lib/devLinks'
import { Toggle } from '../../../settings/components/Toggle'
import { updateBot, type Bot, type BotPatch } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { addBotLink } from '../../lib/addBotLink'
import { useAddBotStore } from '../../store/addBotStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import CopyField from '../CopyField'
import Panel from '../Panel'
import ListingPanel from './ListingPanel'
import PermissionPicker from './PermissionPicker'

const READS_HINT =
  'Desligado, o bot só recebe comandos, as mensagens que o mencionam ou respondem a ele e o que escrevem no privado dele. É o recomendado. Ligado, recebe tudo que for escrito nos canais que ele enxerga, e quem for adicionar o bot vê esse aviso.'

/** Quem adiciona, por qual link, o que ele lê, o que pede e a vitrine. */
export default function AccessTab({ bot }: { bot: Bot }): React.JSX.Element {
  const { busy, run } = useBusy()
  const save = (patch: BotPatch): void =>
    void run(async () => useMyBotsStore.getState().replace(await updateBot(bot.id, patch)))
  const isPublic = bot.visibility === 'public'

  return (
    <div className="flex flex-col gap-4">
      <Panel title="Quem pode adicionar">
        <Toggle
          title="Bot público"
          description={
            isPublic
              ? 'Qualquer pessoa com o link pode pôr o bot no servidor dela.'
              : 'Só você pode pôr este bot nos seus servidores.'
          }
          checked={isPublic}
          onChange={() => save({ visibility: isPublic ? 'private' : 'public' })}
        />
        <CopyField label="Link para adicionar" value={addBotLink(bot.id, appWebOrigin())} copyLabel="Copiar link" />
        <Button
          variant="secondary"
          icon={PlusIcon}
          className="self-start"
          onClick={() => useAddBotStore.getState().open(bot.id)}
        >
          Adicionar a um servidor meu
        </Button>
      </Panel>
      <Panel title="Mensagens">
        <Toggle
          title="Ler todas as mensagens"
          description={READS_HINT}
          checked={bot.reads_messages}
          onChange={() => save({ reads_messages: !bot.reads_messages })}
        />
        {bot.reads_messages && bot.server_count > 0 && (
          <p className="rounded-lg bg-warning/10 px-3 py-2 text-ds-sm text-warning">
            Nos servidores em que ele já está, quem gerencia ainda precisa aceitar, em Bots nas
            configurações do servidor.
          </p>
        )}
      </Panel>
      <Panel title="O que ele pede" hint="Quem adiciona vê esta lista e pode tirar o que não quiser dar.">
        <PermissionPicker
          value={bot.default_permissions}
          saving={busy}
          onSave={(default_permissions) => save({ default_permissions })}
        />
      </Panel>
      <ListingPanel bot={bot} />
    </div>
  )
}
