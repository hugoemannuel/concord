import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { MessageAttachments } from '../../chat/components/MessageAttachments'
import { MessageGif } from '../../chat/components/MessageGif'
import { MessageSticker } from '../../chat/components/MessageSticker'
import { useAuthorName } from '../../chat/hooks/useAuthorName'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { timeLabel } from '../../chat/lib/dayLabel'
import type { PinnedMessage } from '../api/pins'

function SmallButton({ label, hint, danger, onPress }: { label: string; hint: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.small, pressed && (danger ? styles.smallDanger : styles.smallBrand)]}>
      <Text style={[styles.smallText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  )
}

function PinnedItem({ pin, nicknames, canUnpin, onJump, onUnpin }: { pin: PinnedMessage; nicknames?: Nicknames; canUnpin: boolean; onJump: () => void; onUnpin: () => void }) {
  const author = useAuthorName(pin, nicknames)
  const pinnerNickname = useFriendNickname(pin.conversation_id ? pin.pinned_by_id : undefined)
  const pinnedBy = pinnerNickname || serverDisplayName({ nickname: nicknames?.[pin.pinned_by_id ?? ''] }, pin.pinned_by, 'Alguém')
  const now = new Date()
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar name={author} uri={pin.author?.avatar_url} size={24} />
        <Text style={styles.author} numberOfLines={1}>
          {author}
        </Text>
        <Text style={styles.time}>{timeLabel(pin.created_at, now)}</Text>
        <View style={styles.actions}>
          <SmallButton label="Ir" hint="Ir para a mensagem no chat" onPress={onJump} />
          {canUnpin ? <SmallButton label="Desafixar" hint="Desafixar mensagem" danger onPress={onUnpin} /> : null}
        </View>
      </View>
      {pin.content ? <Text style={styles.content}>{pin.content}</Text> : null}
      {pin.sticker ? <MessageSticker sticker={pin.sticker} /> : null}
      {pin.gif_url ? <MessageGif gifUrl={pin.gif_url} metadata={pin.gif_metadata} /> : null}
      {pin.attachments?.length ? <MessageAttachments attachments={pin.attachments} /> : null}
      <View style={styles.footer}>
        <Ionicons name="pin" size={12} color={colors.yellow} />
        <Text style={styles.footerText}>
          Fixado por <Text style={styles.footerStrong}>{pinnedBy}</Text> em {timeLabel(pin.pinned_at, now)}
        </Text>
      </View>
    </View>
  )
}

function Empty() {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name="pin-outline" size={24} color={colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>Nenhuma mensagem fixada ainda</Text>
      <Text style={styles.emptyHint}>Mensagens importantes do canal podem ser fixadas aqui para consulta rápida.</Text>
    </View>
  )
}

interface PinnedMessagesSheetProps {
  pins: PinnedMessage[]
  /** Os apelidos do servidor do canal. */
  nicknames?: Nicknames
  loaded: boolean
  canUnpin: boolean
  onJump: (messageId: string) => void
  onUnpin: (messageId: string) => void
  onClose: () => void
}

/** Lista das fixadas do canal (o popover do desktop, em folha de baixo): ir até a mensagem e desafixar. */
export function PinnedMessagesSheet({ pins, nicknames, loaded, canUnpin, onJump, onUnpin, onClose }: PinnedMessagesSheetProps) {
  const body = !loaded && pins.length === 0 ? <ActivityIndicator color={colors.textMuted} style={styles.loading} /> : pins.length === 0 ? <Empty /> : null
  return (
    <ModalSheet title={`Mensagens fixadas · ${pins.length}/50`} onClose={onClose}>
      {body ?? (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {pins.map((pin) => (
            <PinnedItem key={pin.id} pin={pin} nicknames={nicknames} canUnpin={canUnpin} onJump={() => onJump(pin.id)} onUnpin={() => onUnpin(pin.id)} />
          ))}
        </ScrollView>
      )}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  list: { maxHeight: 520 },
  listContent: { gap: spacing.md, paddingBottom: spacing.md },
  loading: { paddingVertical: spacing.xl },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  author: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  actions: { marginLeft: 'auto', flexDirection: 'row', gap: spacing.xs },
  small: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: veil(0.05) },
  smallBrand: { backgroundColor: colors.brand },
  smallDanger: { backgroundColor: 'rgba(218,62,68,0.2)' },
  smallText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '600' },
  dangerText: { color: colors.textDanger },
  content: { color: colors.textNormal, fontSize: fontSize.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { flexShrink: 1, color: colors.textFaint, fontSize: 11 },
  footerStrong: { color: colors.textMuted, fontWeight: '700' },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: veil(0.05) },
  emptyTitle: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'center' },
  emptyHint: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' }
})
