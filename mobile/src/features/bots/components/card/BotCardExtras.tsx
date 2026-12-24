import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { useAuthStore } from '../../../auth/store/authStore'
import type { BotCommand } from '../../../botMessages/lib/types'
import { useCommandStore } from '../../../botMessages/store/commandStore'
import { useActiveRoomStore } from '../../../chat/store/activeRoomStore'
import { getBot, type PublicBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { canAdd } from '../../lib/installPlan'

const MAX_COMMANDS = 8
const NONE: BotCommand[] = []

/** Os comandos do bot na sala aberta por baixo do perfil: os mesmos que o "/" mostra ali. */
function useBotCommands(botId: string): BotCommand[] {
  const room = useActiveRoomStore((s) => (s.active ? `${s.active.kind}:${s.active.id}` : null))
  useEffect(() => {
    if (room) void useCommandStore.getState().load(room)
  }, [room])
  return useCommandStore((s) => (room ? s.byRoom[room]?.find((b) => b.id === botId)?.commands : undefined) ?? NONE)
}

function Commands({ commands }: { commands: BotCommand[] }) {
  if (commands.length === 0) return null
  const rest = commands.length - MAX_COMMANDS
  return (
    <View style={styles.block}>
      <Text style={styles.label}>Comandos</Text>
      <Text style={styles.text}>
        {commands
          .slice(0, MAX_COMMANDS)
          .map((c) => `/${c.name}`)
          .join('  ')}
        {rest > 0 ? ` e mais ${rest}` : ''}
      </Text>
    </View>
  )
}

function BotCard({ bot, serverId }: { bot: PublicBot; serverId?: string }) {
  const router = useRouter()
  const meId = useAuthStore((s) => s.user?.id)
  const commands = useBotCommands(bot.id)
  const add = (): void => router.push({ pathname: '/bots/[botId]/adicionar', params: serverId ? { botId: bot.id, servidor: serverId } : { botId: bot.id } })
  return (
    <View style={styles.box}>
      <View style={styles.block}>
        <Text style={styles.label}>Criado por</Text>
        <Text style={styles.text}>{bot.owner?.display_name ?? 'Conta apagada'}</Text>
      </View>
      <Text style={bot.verified ? styles.verified : styles.muted}>{bot.verified ? 'Verificado pelo time da Salinha' : 'O time da Salinha não conferiu este bot.'}</Text>
      <Commands commands={commands} />
      {canAdd(bot, meId) ? <Button title="Adicionar ao servidor" variant="secondary" onPress={add} /> : null}
    </View>
  )
}

/** No perfil de um bot da comunidade: dono, selo, comandos e adicionar. Sem a ficha (privado, sem rede), nada. */
export function BotCardExtras({ botId, serverId }: { botId: string; serverId?: string }) {
  const bot = useLoad(botId, () => getBot(botId))
  return bot.data ? <BotCard bot={bot.data} serverId={serverId} /> : null
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  block: { gap: 2 },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  verified: { color: colors.textPositive, fontSize: fontSize.sm }
})
