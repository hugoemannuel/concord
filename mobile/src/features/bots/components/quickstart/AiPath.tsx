import { useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { TextLink } from '../../../../shared/ui/TextLink'
import { getRulesSchema } from '../../../botRules/api/rules'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { useLoad } from '../../hooks/useLoad'
import { usePromptServer } from '../../hooks/usePromptServer'
import { AI_SITES, type AiSite } from '../../lib/ai/aiSites'
import { buildBotPrompt, type BotPromptFormat } from '../../lib/ai/botPrompt'
import { apiOrigin, LLMS_URL } from '../../lib/devLinks'
import type { PathProps } from './paths'
import { Step } from './Step'

const FORMATS: { id: BotPromptFormat; label: string }[] = [
  { id: 'regras', label: 'Regras prontas (sem programa)' },
  { id: 'codigo', label: 'Um programa em código' }
]

const FORMAT_HINT: Record<BotPromptFormat, string> = {
  regras: 'Quem roda é a Salinha: o bot fica ligado sempre, sem nada no seu computador. Serve para a maioria.',
  codigo: 'Para o que as regras não fazem. O programa roda no seu computador ou num servidor seu.'
}

/** O que fazer com a resposta, conforme o que foi pedido. */
function AfterStep({ format, onPath, onRules }: { format: BotPromptFormat } & Pick<PathProps, 'onPath' | 'onRules'>) {
  if (format === 'regras') {
    return (
      <Step n={3} title="Cole a resposta nas regras do bot">
        <Text style={styles.text}>Abra as regras, toque em Colar da IA e cole a resposta inteira. Antes de salvar, você vê em frases o que vai mudar.</Text>
        <Button title="Abrir as regras" variant="secondary" onPress={onRules} />
      </Step>
    )
  }
  return (
    <Step n={3} title="Ligue o programa">
      <Text style={styles.text}>
        Salve a resposta como <Text style={styles.code}>bot.mjs</Text> e siga os passos de Com código. O token vai só no arquivo <Text style={styles.code}>.env</Text>, nunca na conversa com a IA.
      </Text>
      <Button title="Ver os passos" variant="secondary" onPress={() => onPath('codigo')} />
    </Step>
  )
}

/** O texto que vai para a IA, fechado até alguém querer ler. */
function PromptText({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false)
  if (!open) return <TextLink title="Ver o texto" onPress={() => setOpen(true)} />
  return (
    <Text accessibilityLabel="Texto para a IA" style={styles.prompt}>
      {prompt}
    </Text>
  )
}

/** Com IA: a pessoa pede, copia o texto pronto e cola na IA dela. */
export function AiPath({ bot, target, request, onRequest, onPath, onRules }: PathProps) {
  const [format, setFormat] = useState<BotPromptFormat>('regras')
  const server = usePromptServer(target?.id ?? null)
  const { data: schema } = useLoad('esquema', getRulesSchema)
  const prompt = buildBotPrompt({ bot, request, format, server, schema, apiUrl: apiOrigin(), llmsUrl: LLMS_URL })
  const copyAndOpen = (site: AiSite): void => {
    void copyText(prompt, 'Copiado.')
    void Linking.openURL(site.url).catch(() => {})
  }
  return (
    <View style={styles.steps}>
      <Step n={1} title="Diga o que o bot deve fazer">
        <Input label="O que o bot deve fazer" value={request} onChangeText={onRequest} multiline style={styles.request} placeholder="ex.: dê boas-vindas em #geral, responda /regras com as regras e lembre do futebol toda quinta às 18h." />
        <ChipGroup label="O que a IA devolve" options={FORMATS} value={format} onPick={(id) => setFormat(id as BotPromptFormat)} />
        <Text style={styles.hint}>{FORMAT_HINT[format]}</Text>
      </Step>
      <Step n={2} title="Copie o texto pronto e cole na sua IA">
        {AI_SITES.map((site) => (
          <Button key={site.id} title={`Copiar e abrir o ${site.name}`} onPress={() => copyAndOpen(site)} />
        ))}
        <Button title="Só copiar" variant="secondary" onPress={() => void copyText(prompt, 'Copiado.')} />
        <Text style={styles.hint}>
          O texto leva o seu pedido, o nome do bot e o que a IA precisa saber sobre a Salinha{server ? `, com os nomes dos canais abertos e dos cargos de ${server.name}` : ''}. O token não vai. Serve em qualquer IA.
        </Text>
        <PromptText prompt={prompt} />
      </Step>
      <AfterStep format={format} onPath={onPath} onRules={onRules} />
    </View>
  )
}

const styles = StyleSheet.create({
  steps: { gap: spacing.xl },
  request: { minHeight: 104, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  text: { color: colors.textMuted, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  code: { color: colors.textNormal, fontFamily: 'monospace' },
  prompt: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput, color: colors.textNormal, fontFamily: 'monospace', fontSize: fontSize.xs }
})
