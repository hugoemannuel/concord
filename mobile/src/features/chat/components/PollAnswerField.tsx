import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { POLL_ANSWER_MAX, POLL_EMOJIS, type PollDraftAnswer } from '../lib/polls'

const URL_MAX = 512

type Media = Pick<PollDraftAnswer, 'emoji' | 'image_url'>

/** O emoji ou a mini imagem de uma resposta: a grade, o link de uma imagem e tirar. */
function MediaPicker({ answer, onChange }: { answer: PollDraftAnswer; onChange: (media: Media) => void }) {
  const [url, setUrl] = useState(answer.image_url)
  return (
    <View style={styles.picker}>
      <View style={styles.grid}>
        {POLL_EMOJIS.map((emoji) => {
          const on = answer.emoji === emoji
          return (
            <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={emoji} accessibilityState={{ selected: on }} onPress={() => onChange({ emoji, image_url: '' })} style={[styles.cell, on && styles.cellOn]}>
              <Text style={styles.emoji}>{emoji}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={styles.link}>
        <TextInput
          accessibilityLabel="ou link de uma imagem (https://…)"
          placeholder="ou link de uma imagem (https://…)"
          placeholderTextColor={colors.textFaint}
          value={url}
          maxLength={URL_MAX}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />
        <Button title="Usar" variant="secondary" disabled={!url.trim()} onPress={() => onChange({ emoji: '', image_url: url.trim() })} />
      </View>
      {answer.emoji || answer.image_url ? (
        <Pressable accessibilityRole="button" onPress={() => onChange({ emoji: '', image_url: '' })} style={styles.remove}>
          <Text style={styles.removeText}>Remover emoji/imagem</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** O que a resposta tem: o emoji, ou o sinal de imagem (ela só aparece na enquete: o app não abre links de fora). */
function MediaMark({ answer }: { answer: PollDraftAnswer }) {
  if (answer.emoji) return <Text style={styles.emoji}>{answer.emoji}</Text>
  const hasImage = Boolean(answer.image_url)
  return <Ionicons name={hasImage ? 'image' : 'happy-outline'} size={20} color={hasImage ? colors.textBrand : colors.textMuted} />
}

interface PollAnswerFieldProps {
  index: number
  answer: PollDraftAnswer
  removable: boolean
  pickerOpen: boolean
  onTogglePicker: () => void
  onClosePicker: () => void
  onChange: (change: Partial<PollDraftAnswer>) => void
  onRemove: () => void
}

/** Uma resposta da enquete: o emoji ou imagem (toque abre as opções), o texto e o X. */
export function PollAnswerField({ index, answer, removable, pickerOpen, onTogglePicker, onClosePicker, onChange, onRemove }: PollAnswerFieldProps) {
  const choose = (media: Media): void => {
    onChange(media)
    onClosePicker()
  }
  return (
    <View>
      <View style={styles.answer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Emoji ou imagem da resposta ${index + 1}`}
          accessibilityState={{ expanded: pickerOpen }}
          onPress={onTogglePicker}
          style={styles.mediaButton}
        >
          <MediaMark answer={answer} />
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
      {pickerOpen ? <MediaPicker answer={answer} onChange={choose} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  answer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mediaButton: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgInput },
  emoji: { color: colors.textNormal, fontSize: 20 },
  input: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  picker: { gap: spacing.sm, marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  cell: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  cellOn: { backgroundColor: 'rgba(88,101,242,0.3)' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  remove: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  removeText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' }
})
