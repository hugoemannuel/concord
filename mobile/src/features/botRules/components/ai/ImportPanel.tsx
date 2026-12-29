import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { BotScreenFrame } from '../../../bots/components/BotScreenFrame'
import { ChipGroup } from '../../../settings/components/profile/controls'
import type { BotRule, RuleProblem } from '../../api/rules'
import { useBackGuard } from '../../../bots/hooks/useBackGuard'
import { useImport } from '../../hooks/useImport'
import { correctionRequest } from '../../lib/aiAnswer'
import type { Places } from '../../lib/places'
import { planImport, type ImportMode, type RuleChange } from '../../lib/ruleDiff'
import { StepTitle } from '../form/Part'
import { RulePhrase } from '../list/RulePhrase'
import { Notice } from '../Notice'

const KIND: Record<RuleChange['kind'], { label: string; color: string }> = {
  new: { label: 'Nova', color: colors.textPositive },
  changed: { label: 'Muda', color: colors.textWarning },
  removed: { label: 'Sai', color: colors.textDanger },
  same: { label: 'Igual', color: colors.textMuted }
}

const MODES = [
  { id: 'add', label: 'Juntar às que já tem' },
  { id: 'replace', label: 'Trocar todas' }
]

/** O que vai mudar, em frases, antes de salvar. */
function Changes({ changes, rules, places }: { changes: RuleChange[]; rules: BotRule[]; places: Places | null }) {
  return (
    <View accessibilityLabel="O que vai mudar" style={styles.list}>
      {changes.map(({ kind, rule }, i) => (
        <View key={i} style={styles.change}>
          <Text style={[styles.kind, { color: KIND[kind].color }]}>{KIND[kind].label}</Text>
          <RulePhrase rule={rule} rules={rules} places={places} />
        </View>
      ))}
    </View>
  )
}

/** Os erros do jeito que a IA entende, com o botão para levar de volta. */
function Problems({ problems }: { problems: RuleProblem[] }) {
  return (
    <View accessibilityRole="alert" style={styles.problems}>
      <Text style={styles.text}>
        A resposta tem {problems.length === 1 ? 'um problema' : `${problems.length} problemas`}. Copie o recado abaixo e cole na mesma conversa com a IA: ela corrige e manda de novo.
      </Text>
      {problems.map((p, i) => (
        <Text key={i} style={styles.problem}>
          <Text style={styles.path}>{p.path}</Text>: {p.message}
        </Text>
      ))}
      <Button title="Copiar o recado para a IA" variant="secondary" onPress={() => void copyText(correctionRequest(problems), 'Copiado.')} />
    </View>
  )
}

const sentence = (text: string): string => `${text[0].toUpperCase()}${text.slice(1)}.`

interface ImportPanelProps {
  botId: string
  rules: BotRule[]
  places: Places | null
  onSave: (mode: ImportMode, incoming: BotRule[]) => Promise<void>
  onClose: () => void
}

/** Colar o que a IA devolveu: confere, mostra o que muda e só então salva. */
export function ImportPanel({ botId, rules, places, onSave, onClose }: ImportPanelProps) {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<ImportMode>('add')
  const { busy, error, problems, checked, check, again, work } = useImport(botId, rules)
  const plan = checked && planImport(rules, checked.incoming, mode)
  const back = useBackGuard(false, checked ? again : onClose)
  const failure = error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {error}
    </Text>
  ) : null

  if (!checked || !plan) {
    return (
      <BotScreenFrame title="Colar da IA" onBack={back}>
        <Input label="Resposta da IA" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} spellCheck={false} placeholder="Cole aqui a resposta inteira. Pode ter texto em volta." style={styles.answer} />
        {problems.length > 0 ? <Problems problems={problems} /> : null}
        {failure}
        <Button title="Conferir" loading={busy} disabled={!text.trim()} onPress={() => void check(text)} />
      </BotScreenFrame>
    )
  }
  return (
    <BotScreenFrame title="Colar da IA" onBack={back}>
      <StepTitle>Confira o que vai mudar</StepTitle>
      {rules.length > 0 ? <ChipGroup label="O que fazer com as regras de agora" options={MODES} value={mode} onPick={(id) => setMode(id as ImportMode)} /> : null}
      <Changes changes={plan.changes} rules={[...plan.rules, ...rules]} places={places} />
      {checked.warnings.map((w) => (
        <Notice key={w.path + w.message} text={sentence(w.message)} />
      ))}
      {failure}
      <Button title="Salvar no bot" loading={busy} onPress={() => void work(() => onSave(mode, checked.incoming))} />
      <Button title="Colar de novo" variant="secondary" disabled={busy} onPress={again} />
    </BotScreenFrame>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  change: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.03) },
  kind: { fontSize: fontSize.xs, lineHeight: 20, fontWeight: '700' },
  problems: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.red },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  problem: { color: colors.textNormal, fontSize: fontSize.xs },
  path: { color: colors.textDanger, fontFamily: 'monospace' },
  answer: { minHeight: 200, paddingVertical: spacing.sm, textAlignVertical: 'top', fontFamily: 'monospace', fontSize: fontSize.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
