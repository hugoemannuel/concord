import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Fold } from '../../../shared/ui/Fold'
import { CodeBlock } from '../../bots/components/CodeBlock'
import { CopyBox } from '../../bots/components/CopyBox'
import type { Webhook } from '../api/webhooks'
import { curlExample, webhookUrl, webhookUrlHidden } from '../lib/webhookView'

/** Um passo numerado; o que está entre ** aparece em destaque (o nome do botão no outro site). */
function Step({ number, children }: { number: number; children: string }) {
  return (
    <Text style={styles.text}>
      {number}.{' '}
      {children.split('**').map((part, i) => (
        <Text key={i} style={i % 2 === 1 && styles.strong}>
          {part}
        </Text>
      ))}
    </Text>
  )
}

/** Exemplos prontos com o endereço deste webhook: GitHub, curl e outros serviços. */
export function WebhookExamples({ webhook, origin }: { webhook: Webhook; origin: string }) {
  const url = webhookUrl(webhook, origin)
  const hidden = webhookUrlHidden(webhook, origin)
  return (
    <View>
      <Fold title="Avisos do GitHub">
        <View style={styles.steps}>
          <Step number={1}>No repositório, abra **Settings**, **Webhooks** e **Add webhook**.</Step>
          <Step number={2}>Em **Payload URL**, cole este endereço (ele termina em /github):</Step>
          <CopyBox label="Endereço para o GitHub" value={`${url}/github`} shown={`${hidden}/github`} copyLabel="Copiar endereço para o GitHub" />
          <Step number={3}>Em **Content type**, escolha **application/json**.</Step>
          <Step number={4}>Escolha os eventos e salve. Push, pull request, issue, comentário e release chegam no canal.</Step>
        </View>
      </Fold>
      <Fold title="Pelo terminal ou por um programa">
        <CodeBlock title="curl" code={curlExample(url)} shown={curlExample(hidden)} />
      </Fold>
      <Fold title="Outros serviços">
        <Text style={styles.text}>O formato é o mesmo do Discord. Onde o serviço pedir um webhook do Discord, cole o endereço deste aqui: Grafana, Uptime Kuma, Sentry, Home Assistant e muitos outros funcionam assim.</Text>
      </Fold>
    </View>
  )
}

const styles = StyleSheet.create({
  steps: { gap: spacing.sm, paddingBottom: spacing.sm },
  text: { color: colors.textMuted, fontSize: fontSize.sm },
  strong: { color: colors.textNormal, fontWeight: '700' }
})
