import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { updateBot, type Bot, type BotPatch } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { addBotLink } from '../../lib/addBotLink'
import { BOT_PRESETS, permissionSummary, presetOf } from '../../lib/botPermissions'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CopyBox } from '../CopyBox'
import { Panel } from '../Panel'

/** Quem adiciona, por qual link, o que ele lê e o que pede. Cada escolha salva na hora. */
export function BotAccessPanel({ bot, onAdd }: { bot: Bot; onAdd: () => void }) {
  const { busy, run } = useBusy()
  const save = (patch: BotPatch): void => void run(async () => useMyBotsStore.getState().replace(await updateBot(bot.id, patch)))
  const isPublic = bot.visibility === 'public'
  const preset = presetOf(bot.default_permissions)
  const pickPreset = (id: string): void => {
    const picked = BOT_PRESETS.find((p) => p.id === id)
    if (picked && picked !== preset) save({ default_permissions: picked.permissions })
  }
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
        <Button title="Adicionar a um servidor meu" onPress={onAdd} />
      </Panel>
      <Panel title="O que ele pede" hint="Quem adiciona vê a lista e pode tirar o que não quiser dar.">
        <ChipGroup label="O que ele pede" options={BOT_PRESETS} value={preset?.id ?? ''} onPick={pickPreset} />
        <Text style={styles.muted}>{preset ? preset.description : `Escolha própria: ${permissionSummary(bot.default_permissions)}.`}</Text>
        <SwitchRow
          title="Ler todas as mensagens"
          description="Desligado, o bot só recebe comandos, as mensagens que o mencionam ou respondem a ele e o que escrevem no privado dele. É o recomendado. Ligado, recebe tudo que for escrito nos canais que ele enxerga, e quem for adicionar o bot vê esse aviso."
          value={bot.reads_messages}
          disabled={busy}
          onChange={(reads_messages) => save({ reads_messages })}
        />
        {bot.reads_messages && bot.server_count > 0 ? (
          <Text style={styles.warning}>Nos servidores em que ele já está, quem gerencia ainda precisa aceitar, em Bots nas configurações do servidor.</Text>
        ) : null}
      </Panel>
    </>
  )
}

const styles = StyleSheet.create({ muted: { color: colors.textMuted, fontSize: fontSize.sm }, warning: { color: colors.textWarning, fontSize: fontSize.sm } })
