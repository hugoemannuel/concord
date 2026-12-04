import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { CreatePollInput } from '../api/messages'
import { usePollDraft } from '../hooks/usePollDraft'
import { POLL_ANSWER_MAX, POLL_DURATIONS, POLL_EMOJIS, POLL_MAX_ANSWERS, POLL_MIN_ANSWERS, POLL_QUESTION_MAX, type PollDraftAnswer } from '../lib/polls'

interface AnswerFieldProps {
  index: number
  answer: PollDraftAnswer
  removable: boolean
  pickerOpen: boolean
  onTogglePicker: () => void
  onChange: (change: Partial<PollDraftAnswer>) => void
  onRemove: () => void
}

/** Uma resposta: o emoji (toque abre a grade do desktop), o texto e o X. */
function AnswerField({ index, answer, removable, pickerOpen, onTogglePicker, onChange, onRemove }: AnswerFieldProps) {
  return (
    <View>
      <View style={styles.answer}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Emoji da resposta ${index + 1}`} onPress={onTogglePicker} style={styles.emojiButton}>
          {answer.emoji ? <Text style={styles.emoji}>{answer.emoji}</Text> : <Ionicons name="happy-outline" size={20} color={colors.textMuted} />}
        </Pressable>
        <TextInput
          accessibilityLabel={`Resposta ${index + 1}`}
          placeholder={`Resposta ${index + 1}`}
          placeholderTextColor={colors.textFaint}
          value={answer.text}
          maxLength={POLL_ANSWER_MAX}
          onChangeText={(text) => onChange({ text })}
          style={styles.input}
        />
        {removable ? <IconButton icon="close" label={`Remover resposta ${index + 1}`} onPress={onRemove} /> : null}
      </View>
      {pickerOpen ? (
        <View style={styles.grid}>
          {POLL_EMOJIS.map((e) => (
            <Pressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={e}
              accessibilityState={{ selected: answer.emoji === e }}
              onPress={() => onChange({ emoji: answer.emoji === e ? '' : e })}
              style={[styles.cell, answer.emoji === e && styles.cellOn]}
            >
              <Text style={styles.emoji}>{e}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** Criar enquete (o modal do desktop vira uma folha no celular). */
export function CreatePollSheet({ onCreate, onClose }: { onCreate: (input: CreatePollInput) => Promise<void>; onClose: () => void }) {
  const poll = usePollDraft(onCreate, onClose)
  const [picker, setPicker] = useState<number | null>(null)
  const { draft } = poll
  return (
    <ModalSheet title="Criar enquete" onClose={poll.saving ? undefined : onClose}>
      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>Pergunta</Text>
          <Text style={styles.counter}>
            {draft.question.length}/{POLL_QUESTION_MAX}
          </Text>
        </View>
        <TextInput
          accessibilityLabel="Pergunta"
          placeholder="O que você quer perguntar?"
          placeholderTextColor={colors.textFaint}
          value={draft.question}
          maxLength={POLL_QUESTION_MAX}
          onChangeText={poll.setQuestion}
          style={styles.input}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Respostas</Text>
        {draft.answers.map((a, i) => (
          <AnswerField
            key={i}
            index={i}
            answer={a}
            removable={draft.answers.length > POLL_MIN_ANSWERS}
            pickerOpen={picker === i}
            onTogglePicker={() => setPicker((p) => (p === i ? null : i))}
            onChange={(change) => poll.setAnswer(i, change)}
            onRemove={() => poll.removeAnswer(i)}
          />
        ))}
        {draft.answers.length < POLL_MAX_ANSWERS ? (
          <Pressable accessibilityRole="button" onPress={poll.addAnswer} style={styles.add}>
            <Ionicons name="add" size={18} color={colors.textBrand} />
            <Text style={styles.addText}>Adicionar outra resposta</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Duração</Text>
        <View style={styles.chips}>
          {POLL_DURATIONS.map((d) => {
            const on = draft.duration_hours === d.hours
            return (
              <Pressable key={d.hours} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => poll.setDuration(d.hours)} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{d.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      <SwitchRow title="Permitir múltiplas respostas" value={draft.allow_multiselect} onChange={poll.setMultiselect} />
      {poll.failure ? (
        <Text accessibilityRole="alert" style={styles.failure}>
          {poll.failure}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={poll.saving} />
        <Button title={poll.saving ? 'Publicando…' : 'Publicar'} onPress={() => void poll.publish()} disabled={Boolean(poll.error) || poll.saving} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  counter: { color: colors.textFaint, fontSize: 11 },
  input: { flex: 1, minHeight: MIN_TOUCH, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  answer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emojiButton: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgInput },
  emoji: { fontSize: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  cell: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: 'rgba(88,101,242,0.3)' },
  add: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  addText: { color: colors.textBrand, fontSize: fontSize.sm, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderNormal },
  chipOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.2)' },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm },
  chipTextOn: { color: colors.textStrong, fontWeight: '600' },
  failure: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
