import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { WelcomeAnswers, WelcomeQuestion } from '../api/boasVindas'
import type { WelcomeStep } from '../lib/steps'

export interface WelcomeChannel {
  id: string
  name: string
  type?: string
}

interface WelcomeStepViewProps {
  step: WelcomeStep
  message: string
  rules: string[]
  channels: WelcomeChannel[]
  answers: WelcomeAnswers
  onAnswer: (question: WelcomeQuestion, optionId: string) => void
  /** null: as regras só para ler (rever). */
  agreed: boolean | null
  onAgree: (agreed: boolean) => void
  onChannel: (channel: WelcomeChannel) => void
}

/** Linha de escolha: marcada ou não, com o papel certo para o leitor de tela. */
function Choice({ label, checked, multiple, onPress }: { label: string; checked: boolean; multiple: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.choice, checked && styles.checked]}
    >
      <Text style={styles.choiceText}>{label}</Text>
      <Ionicons name={checked ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={checked ? colors.textBrand : colors.textMuted} />
    </Pressable>
  )
}

function Rules({ rules, agreed, onAgree }: Pick<WelcomeStepViewProps, 'rules' | 'agreed' | 'onAgree'>) {
  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        Regras do servidor
      </Text>
      {rules.map((rule, i) => (
        <View key={i} style={styles.rule}>
          <Text style={styles.number}>{i + 1}</Text>
          <Text style={styles.ruleText}>{rule}</Text>
        </View>
      ))}
      {agreed === null ? null : <Choice label="Li e aceito as regras" checked={agreed} multiple onPress={() => onAgree(!agreed)} />}
    </View>
  )
}

function Question({ question, answers, onAnswer }: { question: WelcomeQuestion } & Pick<WelcomeStepViewProps, 'answers' | 'onAnswer'>) {
  const chosen = answers[question.id] ?? []
  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        {question.text}
      </Text>
      <Text style={styles.hint}>
        {question.required ? 'Obrigatória' : 'Opcional'} · {question.multiple ? 'Escolha quantas quiser' : 'Escolha uma'}
      </Text>
      {question.options.map((o) => (
        <Choice key={o.id} label={o.text} checked={chosen.includes(o.id)} multiple={question.multiple} onPress={() => onAnswer(question, o.id)} />
      ))}
    </View>
  )
}

function Channels({ channels, onChannel }: Pick<WelcomeStepViewProps, 'channels' | 'onChannel'>) {
  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.heading}>
        Por onde começar
      </Text>
      {channels.map((c) => (
        <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Abrir ${c.name}`} onPress={() => onChannel(c)} style={styles.choice}>
          <Text numberOfLines={1} style={styles.choiceText}>
            {c.type === 'forum' ? c.name : `# ${c.name}`}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

/** O conteúdo de um passo das boas-vindas (o WelcomeCard do desktop). */
export function WelcomeStepView(p: WelcomeStepViewProps) {
  switch (p.step.kind) {
    case 'message':
      return <Text style={styles.message}>{p.message}</Text>
    case 'rules':
      return <Rules rules={p.rules} agreed={p.agreed} onAgree={p.onAgree} />
    case 'question':
      return <Question question={p.step.question} answers={p.answers} onAnswer={p.onAnswer} />
    case 'channels':
      return <Channels channels={p.channels} onChannel={p.onChannel} />
  }
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  heading: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  message: { color: colors.textNormal, fontSize: fontSize.md },
  rule: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  number: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  ruleText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  choice: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderNormal,
    backgroundColor: colors.bgInput
  },
  checked: { borderColor: colors.brand },
  choiceText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm }
})
