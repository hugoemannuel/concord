import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { EmojiPickerSheet } from '../../chat/components/EmojiPickerSheet'
import { ReactionEmoji } from '../../chat/components/ReactionEmoji'
import { MAX_TAGS, TAG_NAME_MAX, type TagDraft } from '../lib/forumTags'

interface TagRowProps {
  tag: TagDraft
  onPickEmoji: () => void
  onChange: (patch: Partial<TagDraft>) => void
  onRemove: () => void
}

/** Uma etiqueta em edição: emoji (opcional), nome e apagar. */
function TagRow({ tag, onPickEmoji, onChange, onRemove }: TagRowProps) {
  const name = tag.name || 'nova etiqueta'
  return (
    <View>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={tag.emoji ? `Trocar emoji de ${name}` : `Escolher emoji de ${name}`} onPress={onPickEmoji} style={({ pressed }) => [styles.emoji, pressed && styles.pressed]}>
          {tag.emoji ? <ReactionEmoji emoji={tag.emoji} /> : <Ionicons name="happy-outline" size={20} color={colors.textMuted} />}
        </Pressable>
        <TextInput accessibilityLabel="Nome da etiqueta" placeholder="ex.: Dúvida" placeholderTextColor={colors.textFaint} value={tag.name} maxLength={TAG_NAME_MAX} onChangeText={(next) => onChange({ name: next })} style={styles.input} />
        <IconButton icon="trash-outline" label={`Remover ${name}`} danger onPress={onRemove} />
      </View>
      {tag.emoji ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Sem emoji em ${name}`} onPress={() => onChange({ emoji: '' })} style={styles.clear}>
          <Text style={styles.clearText}>Sem emoji</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

interface TagsEditorProps {
  tags: TagDraft[]
  serverId: string | undefined
  onAdd: () => void
  onChange: (key: string, patch: Partial<TagDraft>) => void
  onRemove: (key: string) => void
}

/** As etiquetas do fórum: até 20, cada uma com nome e, se quiser, um emoji (os do servidor também). */
export function TagsEditor({ tags, serverId, onAdd, onChange, onRemove }: TagsEditorProps) {
  const [picking, setPicking] = useState<string | null>(null)
  return (
    <View style={styles.box}>
      <Text style={styles.label}>{`Etiquetas (${tags.length}/${MAX_TAGS})`}</Text>
      {tags.length === 0 ? <Text style={styles.empty}>Etiquetas ajudam a separar e filtrar os posts.</Text> : null}
      {tags.map((tag) => (
        <TagRow key={tag.key} tag={tag} onPickEmoji={() => setPicking(tag.key)} onChange={(patch) => onChange(tag.key, patch)} onRemove={() => onRemove(tag.key)} />
      ))}
      <Button title="Adicionar etiqueta" variant="secondary" onPress={onAdd} disabled={tags.length >= MAX_TAGS} />
      {picking ? <EmojiPickerSheet title="Escolher emoji" serverId={serverId} onSelect={(emoji) => onChange(picking, { emoji })} onClose={() => setPicking(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emoji: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  pressed: { opacity: 0.75 },
  input: { flex: 1, minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  clear: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start', paddingLeft: MIN_TOUCH + spacing.sm },
  clearText: { color: colors.textLink, fontSize: fontSize.sm }
})
