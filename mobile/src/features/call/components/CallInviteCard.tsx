import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import type { CallInvite, Message } from '../../chat/api/messages'
import { useOpenCallInvite } from '../hooks/useOpenCallInvite'
import { cardView } from '../lib/callInviteCard'
import { INVITE_COPY } from '../lib/callInviteCopy'
import { useFriendNickname } from '../../personalNotes/store/friendNicknameStore'
import { useInviteValidity, useInviteValidityStore } from '../store/inviteValidityStore'

/** Cartão de quando a call acabou (ou o convite foi usado): sem botão. */
function InvalidInvite() {
  return (
    <View style={[styles.card, styles.row]}>
      <View style={styles.badge}>
        <Ionicons name="mail-outline" size={20} color={colors.textDanger} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.invalidTitle}>{INVITE_COPY.cardInvalidTitle}</Text>
        <Text style={styles.hint}>{INVITE_COPY.cardInvalidHint}</Text>
      </View>
    </View>
  )
}

/** O cartão de um convite válido: onde é a call, quem convidou e o "Abrir" (só para quem recebeu). */
function ValidInvite({ message, invite, isMine }: { message: Message; invite: CallInvite; isMine: boolean }) {
  const card = useMemo(() => ({ callId: invite.call_id, messageId: message.id, role: isMine ? ('inviter' as const) : ('invitee' as const) }), [invite.call_id, message.id, isMine])
  const validity = useInviteValidity(card)
  const { busy, open } = useOpenCallInvite(invite)
  useEffect(() => {
    void useInviteValidityStore.getState().ensure(card)
  }, [card])
  const nickname = useFriendNickname(message.author_id)
  const authorName = nickname || message.author?.display_name || message.author?.username || ''
  const view = cardView({ invite, authorName, isMine, validity })
  if (view.kind === 'invalid') return <InvalidInvite />
  return (
    <View accessible={false} accessibilityLabel={view.title} style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="volume-high-outline" size={16} color={colors.textMuted} />
        <Text style={styles.place} numberOfLines={1}>
          {view.place}
        </Text>
      </View>
      <View style={styles.highlight}>
        <Text style={styles.title}>{view.title}</Text>
        <Avatar name={authorName} uri={message.author?.avatar_url} size={48} decorationUrl={message.author?.avatar_decoration_url} />
      </View>
      {view.button !== 'none' ? <Button title={INVITE_COPY.cardOpen} onPress={open} disabled={view.button === 'loading' || busy} /> : null}
    </View>
  )
}

/** Cartão do convite para a call dentro da mensagem da DM; vira "Convite inválido" sozinho quando a call acaba. */
export function CallInviteCard({ message }: { message: Message }) {
  const meId = useAuthStore((s) => s.user?.id)
  const invite = message.call_invite
  if (!invite) return null
  return <ValidInvite message={message} invite={invite} isMine={message.author_id === meId} />
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.xs, maxWidth: 360, gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  texts: { flex: 1, minWidth: 0 },
  invalidTitle: { color: colors.textDanger, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  place: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs },
  highlight: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(94, 180, 121, 0.1)' },
  title: { flex: 1, minWidth: 0, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' }
})
