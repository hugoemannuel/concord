import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { updateBot, type Bot, type BotPatch } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { addBotLink } from '../../lib/addBotLink'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CopyBox } from '../CopyBox'
import { Panel } from '../Panel'
import { BotPermissionPicker } from './BotPermissionPicker'
import { ListingPanel } from './ListingPanel'

const READS_HINT =
  'Desligado, o bot só recebe comandos, as mensagens que o mencionam ou respondem a ele e o que escrevem no privado dele. É o recomendado. Ligado, recebe tudo que for escrito nos canais que ele enxerga, e quem for adicionar o bot vê esse aviso.'

/** Quem adiciona, por qual link, o que ele lê, o que pede e a vitrine. Cada escolha salva na hora. */
export function BotAccessPanel({ bot, onAdd }: { bot: Bot; onAdd: () => void }) {
  const { busy, run } = useBusy()
  const save = (patch: BotPatch): void => void run(async () => useMyBotsStore.getState().replace(await updateBot(bot.id, patch)))
  const isPublic = bot.visibility === 'public'
  return (
    <>
      <Panel title="Quem pode adicionar">
        <SwitchRow
          title="Bot público"
          description={isPublic ? 'Qualquer pessoa com o link pode pôr o bot no servidor dela.' : 'Só você pode pôr este bot nos seus servidores.'}
          value={isPublic}
          disabled={busy}
          onChange={(on) => save({ visibility: on ? 'public' : 'private' })}
        />
        <CopyBox label="Link para adicionar" value={addBotLink(bot.id)} copyLabel="Copiar link" />
        <Button title="Adicionar a um servidor meu" variant="secondary" onPress={onAdd} />
      </Panel>
      <Panel title="Mensagens">
        <SwitchRow title="Ler todas as mensagens" description={READS_HINT} value={bot.reads_messages} disabled={busy} onChange={(reads_messages) => save({ reads_messages })} />
        {bot.reads_messages && bot.server_count > 0 ? (
          <Text style={styles.warning}>Nos servidores em que ele já está, quem gerencia ainda precisa aceitar, em Bots nas configurações do servidor.</Text>
        ) : null}
      </Panel>
      <Panel title="O que ele pede" hint="Quem adiciona vê esta lista e pode tirar o que não quiser dar.">
        <BotPermissionPicker value={bot.default_permissions} saving={busy} onSave={(default_permissions) => save({ default_permissions })} />
      </Panel>
      <ListingPanel bot={bot} />
    </>
  )
}

const styles = StyleSheet.create({ warning: { color: colors.textWarning, fontSize: fontSize.sm } })
