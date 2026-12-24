import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import type { ServerMember } from '../../../servers/api/members'
import { useServerMembersStore } from '../../../servers/store/serverMembersStore'
import { uninstallBot, type InstalledBot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { permissionSummary } from '../../lib/botPermissions'
import { installedLine } from '../../lib/installedView'
import { BotHeading } from '../BotHeading'
import { InstalledBotSheet } from './InstalledBotSheet'

const NOBODY: ServerMember[] = []

interface InstalledBotRowProps {
  serverId: string
  item: InstalledBot
  perms: number
  onSaved: (item: InstalledBot) => void
  onRemoved: (botId: string) => void
}

/** Um bot instalado: quem pôs, o que pode, mudar e tirar. */
export function InstalledBotRow({ serverId, item, perms, onSaved, onRemoved }: InstalledBotRowProps) {
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NOBODY)
  const [open, setOpen] = useState<'permissions' | 'remove' | null>(null)
  const close = (): void => setOpen(null)
  const { bot } = item
  const remove = async (): Promise<void> => {
    if (await orToast(() => uninstallBot(serverId, bot.id))) onRemoved(bot.id)
  }
  return (
    <View style={styles.card}>
      <BotHeading bot={bot} line={installedLine(item, members)} />
      <Text style={styles.muted}>{permissionSummary(item.permissions)}</Text>
      {item.reads_messages ? <Text style={styles.reads}>Lê as mensagens dos canais que enxerga</Text> : null}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Permissões" label={`Permissões de ${bot.name}`} variant="secondary" onPress={() => setOpen('permissions')} />
        </View>
        <View style={styles.action}>
          <Button title="Tirar" label={`Tirar ${bot.name}`} variant="secondary" onPress={() => setOpen('remove')} />
        </View>
      </View>
      {open === 'permissions' ? <InstalledBotSheet serverId={serverId} item={item} perms={perms} onSaved={onSaved} onClose={close} /> : null}
      {open === 'remove' ? (
        <ConfirmSheet title={`Tirar ${bot.name}`} confirmLabel="Tirar do servidor" onClose={close} onConfirm={remove}>
          O bot sai do servidor e o cargo dele some junto. As mensagens que ele mandou continuam. Dá para adicionar de novo depois.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  reads: { color: colors.textWarning, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 }
})
