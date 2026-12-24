import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { WelcomeAnswers } from '../../api/boasVindas'
import type { WelcomeDraft } from '../../lib/draft'
import { allSteps, finishesHere, stepButton, toggleAnswer } from '../../lib/steps'
import { WelcomeStepView, type WelcomeChannel } from '../WelcomeStepView'

/** O que quem entra vai ver, com o que está no rascunho. Dá para tocar; nada é gravado. */
export function WelcomePreview({ serverName, draft, channels }: { serverName: string; draft: WelcomeDraft; channels: WelcomeChannel[] }) {
  const [wanted, setWanted] = useState(0)
  const [answers, setAnswers] = useState<WelcomeAnswers>({})
  const [agreed, setAgreed] = useState(false)
  const steps = allSteps(draft)
  // O rascunho muda embaixo da prévia: o passo aberto pode não existir mais.
  const index = Math.min(wanted, steps.length - 1)
  const step = steps[index]
  if (!step) return <Text style={styles.empty}>Escreva uma mensagem, uma regra ou uma pergunta para ver aqui.</Text>
  const button = stepButton({ step, mode: 'entry', last: finishesHere(steps, index), answers, agreed })
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Boas-vindas a {serverName}</Text>
      {steps.length > 1 ? (
        <Text style={styles.empty}>
          Passo {index + 1} de {steps.length}
        </Text>
      ) : null}
      <WelcomeStepView
        step={step}
        message={draft.message}
        rules={draft.rules}
        channels={channels}
        answers={answers}
        onAnswer={(question, optionId) => setAnswers((a) => toggleAnswer(a, question, optionId))}
        agreed={agreed}
        onAgree={setAgreed}
        onChannel={() => undefined}
      />
      <Button title={button.label} label={`Prévia: ${button.label}`} variant="secondary" disabled={button.disabled} onPress={() => setWanted(index + 1 < steps.length ? index + 1 : 0)} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
