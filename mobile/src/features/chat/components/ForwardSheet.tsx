import { Ionicons } from '@expo/vector-icons'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Message } from '../api/messages'
import { useForwardMessage } from '../hooks/useForwardMessage'
import { filterDestinations, type ForwardDestination } from '../lib/forwardDestinations'
import { messagePreview } from '../lib/messagePreview'

/** O mesmo limite de uma mensagem no servidor. */
const MAX_COMMENT = 4000

function DestinationRow({ item, selected, onPress }: { item: ForwardDestination; selected: boolean; onPress: () => void }) {
  const channel = item.kind === 'channel'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.label, item.hint].filter(Boolean).join(', ')}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.destination, selected && styles.selected, pressed && styles.pressed]}
    >
      <Avatar name={channel ? item.hint : item.label} uri={channel ? item.iconUrl : item.avatar?.url} size={32} square={channel} />
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.label}>
          {item.label}
        </Text>
        {item.hint ? (
          <Text numberOfLines={1} style={styles.hint}>
            {item.hint}
          </Text>
        ) : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={18} color={colors.textStrong} /> : null}
    </Pressable>
  )
}

/** A mensagem que vai ser encaminhada: quem escreveu e a prévia numa linha. */
function Preview({ message }: { message: Message }) {
  return (
    <View style={styles.preview}>
      <Text numberOfLines={1} style={styles.label}>
        {message.author?.display_name || message.author?.username || 'Alguém'}
      </Text>
      <Text numberOfLines={2} style={styles.previewText}>
        {messagePreview(message)}
      </Text>
    </View>
  )
}

/** Encaminhar: escolhe uma conversa ou um canal, com comentário opcional (o modal do desktop, em folha). */
export function ForwardSheet({ message, onClose }: { message: Message; onClose: () => void }) {
  const { destinations, loadingChannels, sending, send } = useForwardMessage(message)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<ForwardDestination | null>(null)
  const [comment, setComment] = useState('')
  const visible = useMemo(() => filterDestinations(destinations, query), [destinations, query])

  const submit = async (): Promise<void> => {
    if (selected && (await send(selected, comment))) onClose()
  }

  return (
    <ModalSheet title="Encaminhar mensagem" onClose={sending ? undefined : onClose}>
      <Preview message={message} />
      <Input label="Buscar canal ou conversa" value={query} onChangeText={setQuery} autoCorrect={false} />
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.list}>
        {visible.map((item) => (
          <DestinationRow key={item.key} item={item} selected={item.key === selected?.key} onPress={() => setSelected(item)} />
        ))}
        {loadingChannels ? <ActivityIndicator color={colors.textMuted} style={styles.note} /> : null}
        {!loadingChannels && visible.length === 0 ? <Text style={[styles.note, styles.hint]}>Nada encontrado.</Text> : null}
      </ScrollView>
      <Input label="Adicionar um comentário (opcional)" value={comment} onChangeText={setComment} maxLength={MAX_COMMENT} />
      <Button title="Encaminhar" variant="contrast" onPress={() => void submit()} disabled={!selected} loading={sending} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  preview: { borderLeftWidth: 2, borderLeftColor: colors.borderStrong, borderRadius: radius.md, backgroundColor: colors.bgSurface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  previewText: { color: colors.textSecondary, fontSize: fontSize.sm },
  list: { maxHeight: 260, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  destination: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  selected: { backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.7 },
  texts: { flex: 1 },
  label: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  note: { textAlign: 'center', paddingVertical: spacing.lg }
})
