import * as Clipboard from 'expo-clipboard'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import type { PendingMessage } from '../lib/pendingMessages'
import { discardPending, pendingMessages, retryPending } from '../store/pendingStore'

function Action({ label, strong, onPress }: { label: string; strong?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Text style={[styles.actionText, strong && styles.strong]}>{label}</Text>
    </Pressable>
  )
}

function PendingRow({ room, item }: { room: string; item: PendingMessage }) {
  const failed = item.status === 'failed'
  return (
    <View style={styles.row}>
      <Text style={[styles.text, failed && styles.textFailed]}>{item.content}</Text>
      {failed ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {`Não enviada${item.error ? ` — ${item.error}` : ''}`}
          </Text>
          <View style={styles.actions}>
            <Action label="Tentar de novo" strong onPress={() => void retryPending(room, item.localId)} />
            <Action label="Copiar" onPress={() => void Clipboard.setStringAsync(item.content)} />
            <Action label="Descartar" onPress={() => discardPending(room, item.localId)} />
          </View>
        </>
      ) : (
        <Text accessibilityLiveRegion="polite" style={styles.sending}>
          Enviando…
        </Text>
      )}
    </View>
  )
}

/**
 * Minhas mensagens que o servidor ainda não confirmou, no fim do chat: "Enviando…" enquanto esperam e "Não enviada",
 * com tentar de novo, se a rede falhou (o texto nunca se perde).
 */
export function PendingMessages({ room }: { room: string }) {
  const pending = pendingMessages.use(room)
  if (pending.length === 0) return null
  return (
    <View accessibilityLabel="Mensagens sendo enviadas">
      {pending.map((item) => (
        <PendingRow key={item.localId} room={room} item={item} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  // Alinhada com o texto das mensagens (depois da foto).
  row: { paddingLeft: spacing.md + 40 + spacing.md, paddingRight: spacing.md, paddingVertical: spacing.xs },
  text: { color: colors.textMuted, fontSize: fontSize.md },
  textFailed: { color: colors.textSecondary },
  sending: { color: colors.textFaint, fontSize: fontSize.xs },
  error: { color: colors.textDanger, fontSize: fontSize.sm, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg },
  action: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  actionText: { color: colors.textMuted, fontSize: fontSize.sm },
  strong: { color: colors.textLink, fontWeight: '600' }
})
