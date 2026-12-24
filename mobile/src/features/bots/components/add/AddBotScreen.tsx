import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { getBot, listInstallTargets, type InstallTarget, type PublicBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { parseBotId } from '../../lib/addBotLink'
import { BotScreenFrame } from '../BotScreenFrame'
import { LoadGate } from '../LoadGate'
import { AddBotForm } from './AddBotForm'

interface AddBotScreenProps {
  /** O id como veio no link. */
  botId: string | undefined
  /** O servidor de onde a pessoa veio (já marcado na lista). */
  wanted: string | null
  onOpenServer: (serverId: string) => void
  onClose: () => void
}

function Done({ bot, target, onOpenServer, onClose }: { bot: PublicBot; target: InstallTarget } & Pick<AddBotScreenProps, 'onOpenServer' | 'onClose'>) {
  return (
    <View style={styles.done}>
      <Ionicons name="checkmark-circle" size={48} color={colors.textPositive} style={styles.check} />
      <Text accessibilityLiveRegion="polite" style={styles.doneText}>
        {bot.name} já está em {target.name}.
      </Text>
      <Button title="Ir para o servidor" onPress={() => onOpenServer(target.id)} />
      <Button title="Fechar" variant="secondary" onPress={onClose} />
    </View>
  )
}

function Targets({ bot, wanted, onDone }: { bot: PublicBot; wanted: string | null; onDone: (target: InstallTarget) => void }) {
  const targets = useLoad(bot.id, () => listInstallTargets(bot.id))
  return (
    <LoadGate state={targets} failedText="Só o dono deste bot pode adicioná-lo, ou não deu para carregar agora.">
      {(list) => <AddBotForm bot={bot} targets={list} wanted={wanted} onDone={onDone} />}
    </LoadGate>
  )
}

/** /bots/<id>/adicionar: por link (salinha:// ou tocado no app) ou pelo botão do perfil do bot. */
export function AddBotScreen({ botId: raw, wanted, onOpenServer, onClose }: AddBotScreenProps) {
  const botId = parseBotId(raw)
  const bot = useLoad(botId, () => getBot(botId ?? ''))
  const [done, setDone] = useState<InstallTarget | null>(null)
  return (
    <BotScreenFrame title="Adicionar bot" onBack={onClose}>
      {botId ? (
        <LoadGate state={bot} failedText="Este bot não existe mais, é privado ou não deu para carregar agora.">
          {(b) => (done ? <Done bot={b} target={done} onOpenServer={onOpenServer} onClose={onClose} /> : <Targets bot={b} wanted={wanted} onDone={setDone} />)}
        </LoadGate>
      ) : (
        <Text accessibilityRole="alert" style={styles.wrong}>
          Este link de bot não vale.
        </Text>
      )}
    </BotScreenFrame>
  )
}

const styles = StyleSheet.create({
  done: { gap: spacing.md, paddingVertical: spacing.xl },
  check: { alignSelf: 'center' },
  doneText: { color: colors.textStrong, fontSize: fontSize.md, textAlign: 'center' },
  wrong: { color: colors.textMuted, fontSize: fontSize.md }
})
