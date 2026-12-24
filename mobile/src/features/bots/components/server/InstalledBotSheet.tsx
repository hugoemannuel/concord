import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Banner } from '../../../../shared/ui/Banner'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { PermissionList } from '../../../servers/components/roles/PermissionList'
import { canGrant } from '../../../servers/lib/permissions'
import { installBot, type InstalledBot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { botErrorText } from '../../lib/botErrors'

interface InstalledBotSheetProps {
  serverId: string
  item: InstalledBot
  /** As minhas permissões no servidor: ninguém dá ao bot o que não tem. */
  perms: number
  onSaved: (item: InstalledBot) => void
  onClose: () => void
}

/** O que o bot pode neste servidor, inclusive ler as mensagens. */
export function InstalledBotSheet({ serverId, item, perms, onSaved, onClose }: InstalledBotSheetProps) {
  const [value, setValue] = useState(item.permissions)
  const [reads, setReads] = useState(item.reads_messages)
  const [error, setError] = useState<string | null>(null)
  // O aviso do rodapé ficaria atrás da folha: o erro aparece nela.
  const { busy, run } = useBusy(async (action) => {
    try {
      setError(null)
      await action()
      return true
    } catch (err) {
      setError(botErrorText(err))
      return false
    }
  })
  const save = (): void =>
    void run(async () => {
      onSaved(await installBot(serverId, item.bot.id, { permissions: value, reads_messages: reads }))
      showToast('Permissões do bot salvas.')
      onClose()
    })
  return (
    <ModalSheet title={`Permissões de ${item.bot.name}`} onClose={busy ? undefined : onClose}>
      {item.bot.reads_messages ? (
        <SwitchRow
          title="Ler todas as mensagens"
          description="Ligado, tudo que for escrito nos canais que ele enxerga vai para quem fez o bot. Desligado, ele recebe só os comandos e as mensagens que o mencionam."
          value={reads}
          onChange={setReads}
        />
      ) : (
        <Text style={styles.muted}>Este bot não lê as mensagens do servidor: recebe só os comandos e as mensagens que o mencionam.</Text>
      )}
      <PermissionList value={value} onChange={setValue} canToggle={(bit) => canGrant(perms, bit)} />
      {error ? <Banner message={error} /> : null}
      <Button title="Salvar" loading={busy} onPress={save} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ muted: { color: colors.textMuted, fontSize: fontSize.sm } })
