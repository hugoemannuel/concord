import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { newBotToken, type Bot } from '../../api/bots'
import { orToast } from '../../lib/botErrors'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CopyBox } from '../CopyBox'
import { Panel } from '../Panel'

/** O token recém-criado: a única vez em que ele aparece. */
function NewToken({ botId }: { botId: string }) {
  const token = useMyBotsStore((s) => s.tokens[botId])
  if (!token) return null
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.title}>
        Guarde o token do bot
      </Text>
      <Text style={styles.text}>
        É a senha dele, e aparece só agora. Você só precisa dele para ligar um programa ao bot. Não mande para ninguém, nem para uma IA. Perdeu? Gere outro aqui embaixo.
      </Text>
      <CopyBox label="Token" value={token} copyLabel="Copiar token" />
    </View>
  )
}

/** O token recém-criado, se houver, e trocar por outro: o antigo para de valer na hora. */
export function BotTokenPanel({ bot }: { bot: Bot }) {
  const [asking, setAsking] = useState(false)
  const rotate = async (): Promise<void> => {
    await orToast(async () => useMyBotsStore.getState().keepToken(bot.id, (await newBotToken(bot.id)).token))
  }
  return (
    <Panel title="Token" hint="A senha que um programa usa para entrar como o bot. Bot sem código não precisa dela.">
      <NewToken botId={bot.id} />
      <Button title="Gerar novo token" variant="secondary" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title="Gerar novo token" confirmLabel="Gerar novo" onClose={() => setAsking(false)} onConfirm={rotate}>
          O token de agora para de valer na hora. Se um programa usa este bot, ele se desconecta até você trocar o token lá.
        </ConfirmSheet>
      ) : null}
    </Panel>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(240,178,50,0.4)', backgroundColor: 'rgba(240,178,50,0.1)' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
