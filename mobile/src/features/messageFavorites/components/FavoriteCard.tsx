import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { timeLabel } from '../../chat/lib/dayLabel'
import { messagePreview } from '../../chat/lib/messagePreview'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { MessageFavorite } from '../api/messageFavorites'
import { favoriteAuthor, favoriteOrigin, isUnavailable } from '../lib/favoriteList'

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Remover das favoritas" onPress={onRemove} style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
      <Ionicons name="star" size={20} color={colors.textWarning} />
    </Pressable>
  )
}

/** Favorita de sala que a pessoa não lê mais: sem conteúdo, só o aviso e o remover. */
function UnavailableCard({ onRemove }: { onRemove: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.main}>
        <View style={styles.row}>
          <View style={styles.lock}>
            <Ionicons name="lock-closed" size={16} color={colors.textMuted} />
          </View>
          <View style={styles.body}>
            <Text style={styles.author}>Mensagem indisponível</Text>
            <Text style={styles.origin}>Você não tem mais acesso a essa conversa.</Text>
          </View>
        </View>
      </View>
      <RemoveButton onRemove={onRemove} />
    </View>
  )
}

/** Um item das favoritas: tocar abre a mensagem no chat; a estrela tira da lista. */
export function FavoriteCard({ favorite, onOpen, onRemove }: { favorite: MessageFavorite; onOpen: () => void; onRemove: () => void }) {
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const { message } = favorite
  if (isUnavailable(favorite) || !message) return <UnavailableCard onRemove={onRemove} />
  const name = favoriteAuthor(favorite, nicknames)
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityHint="Ir para a mensagem" onPress={onOpen} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <Text style={styles.origin} numberOfLines={1}>
          {favoriteOrigin(favorite, nicknames)}
        </Text>
        <View style={styles.row}>
          <Avatar name={name} uri={message.author?.avatar_url} size={32} />
          <View style={styles.body}>
            <View style={styles.head}>
              <Text style={styles.author} numberOfLines={1}>
                {name}
              </Text>
              <Text style={styles.time}>{timeLabel(message.created_at, new Date())}</Text>
            </View>
            <Text style={styles.text} numberOfLines={4}>
              {messagePreview(message)}
            </Text>
          </View>
        </View>
      </Pressable>
      <RemoveButton onRemove={onRemove} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface, overflow: 'hidden' },
  main: { flex: 1, minWidth: 0, gap: spacing.xs, padding: spacing.md },
  pressed: { backgroundColor: colors.bgAccent },
  origin: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  row: { flexDirection: 'row', gap: spacing.md },
  body: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
  author: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  text: { marginTop: 2, color: colors.textNormal, fontSize: fontSize.sm },
  lock: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: veil(0.05) },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }
})
