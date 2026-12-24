import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { installBot, type InstallTarget, type PublicBot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { firstTarget, installPlan } from '../../lib/installPlan'
import { useBotInstallsStore } from '../../store/botInstallsStore'
import { BotHeading } from '../BotHeading'
import { PermissionLines } from './PermissionLines'
import { TargetList } from './TargetList'

interface AddBotFormProps {
  bot: PublicBot
  targets: InstallTarget[]
  /** O servidor de onde a pessoa veio. */
  wanted: string | null
  onDone: (target: InstallTarget) => void
}

/** Escolhe o servidor, mostra o que o bot vai poder fazer e adiciona. */
export function AddBotForm({ bot, targets, wanted, onDone }: AddBotFormProps) {
  const [serverId, setServerId] = useState(() => firstTarget(targets, wanted))
  const [off, setOff] = useState(0)
  const [reads, setReads] = useState(true)
  const { busy, run } = useBusy()
  const target = targets.find((t) => t.id === serverId) ?? null
  const plan = installPlan(bot, target, off, reads)

  const install = (): void => {
    if (!target) return
    void run(async () => {
      await installBot(target.id, bot.id, plan.input)
      useBotInstallsStore.getState().bump()
      onDone(target)
    })
  }

  return (
    <View style={styles.form}>
      <BotHeading bot={bot} size={56} />
      {bot.description ? <Text style={styles.text}>{bot.description}</Text> : null}
      {bot.verified ? null : <Text style={styles.warning}>O time da Salinha não conferiu este bot. Só adicione se você confia em quem criou.</Text>}
      {targets.length === 0 ? (
        <Text style={styles.empty}>Você não gerencia nenhum servidor. Crie um ou mande o link deste bot a quem gerencia.</Text>
      ) : (
        <TargetList targets={targets} value={serverId} onChange={setServerId} />
      )}
      {target && bot.reads_messages ? (
        <View style={styles.reads}>
          <SwitchRow
            title="Deixar ler as mensagens"
            description="Tudo que for escrito nos canais que ele enxerga vai para quem fez o bot. Desligue para ele receber só os comandos e as mensagens que o mencionam; algumas funções podem parar."
            value={reads}
            onChange={setReads}
          />
        </View>
      ) : null}
      {target ? <PermissionLines plan={plan} off={off} onChange={setOff} /> : null}
      <Button title={target ? `Adicionar a ${target.name}` : 'Escolha um servidor'} loading={busy} disabled={!target} onPress={install} />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  text: { color: colors.textNormal, fontSize: fontSize.md },
  warning: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: 'rgba(240,178,50,0.12)', color: colors.textWarning, fontSize: fontSize.sm },
  empty: { padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
  reads: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(240,178,50,0.4)', backgroundColor: 'rgba(240,178,50,0.1)' }
})
