import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { LinkText } from '../../../chat/components/markdown/LinkText'
import { useBotOnline } from '../../hooks/useBotOnline'
import { envFile, hideToken, onlineHint, RUN_COMMAND, sampleCode } from '../../lib/codeSteps'
import { apiOrigin, DEV_DOCS_URL, NODE_URL, SDK_URL } from '../../lib/devLinks'
import { useMyBotsStore } from '../../store/myBotsStore'
import { CodeBlock } from '../CodeBlock'
import type { PathProps } from './paths'
import { Step } from './Step'

/** Sinal ao vivo: muda sozinho quando o programa do bot se conecta. */
function BotOnlineSign({ botId, hint }: { botId: string; hint: string }) {
  const online = useBotOnline(botId)
  return (
    <View accessibilityLiveRegion="polite" style={[styles.sign, online && styles.signOn]}>
      <View style={[styles.dot, online && styles.dotOn]} />
      <Text style={styles.signText}>
        <Text style={online ? styles.on : styles.strong}>{online ? 'Seu bot está online!' : 'Esperando o bot se conectar…'}</Text> {online ? hint : 'Esta linha muda sozinha quando ele ligar.'}
      </Text>
    </View>
  )
}

/** Com código: três passos com o SDK e o sinal de que o bot ligou. */
export function CodePath({ bot, target }: PathProps) {
  const token = useMyBotsStore((s) => s.tokens[bot.id]) ?? null
  const env = envFile(token, apiOrigin())
  return (
    <View style={styles.steps}>
      <Step n={1} title="Crie uma pasta e baixe o SDK nela">
        <Text style={styles.text}>
          É um arquivo só: <LinkText href={SDK_URL}>salinha.js</LinkText>. Precisa do <LinkText href={NODE_URL}>Node 22.7 ou mais novo</LinkText>, sem instalar mais nada.
        </Text>
      </Step>
      <Step n={2} title="Salve estes dois arquivos na mesma pasta">
        <CodeBlock title="bot.mjs" code={sampleCode(bot.name)} />
        <CodeBlock title=".env" code={env} shown={hideToken(env, token)} />
        <Text style={styles.hint}>{token ? 'O token já vai no texto copiado. Não mande o arquivo .env para ninguém.' : 'Troque cole-o-token-aqui pelo token do bot. Não tem mais? Gere outro na aba Avançado.'}</Text>
      </Step>
      <Step n={3} title="Ligue o bot">
        <CodeBlock title="Terminal, dentro da pasta" code={RUN_COMMAND} />
      </Step>
      <BotOnlineSign botId={bot.id} hint={onlineHint(target)} />
      <Text style={styles.text}>
        Botões, listas, formulários e eventos estão na <LinkText href={DEV_DOCS_URL}>documentação</LinkText>.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  steps: { gap: spacing.xl },
  text: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  sign: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  signOn: { borderColor: colors.green },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.interactiveMuted },
  dotOn: { backgroundColor: colors.green },
  signText: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm },
  strong: { color: colors.textStrong, fontWeight: '600' },
  on: { color: colors.textPositive, fontWeight: '600' }
})
