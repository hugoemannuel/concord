import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import type { ProfileData } from '../../profile/lib/profileTypes'
import { relationOf } from '../../profile/lib/relationship'
import { normalizeNickname } from '../../servers/lib/serverNames'
import { useAutoSave } from '../hooks/useAutoSave'
import { NOTES_COPY as COPY } from '../lib/copy'
import { MAX_FRIEND_NICKNAME, MAX_NOTE } from '../lib/saveDraft'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'

function NicknameField({ userId }: { userId: string }) {
  const saved = useFriendNicknameStore((s) => s.nicknames[userId] ?? '')
  const field = useAutoSave(`nickname:${userId}`, saved, (value) => useFriendNicknameStore.getState().save(userId, value), COPY.nicknameSaveFailed)
  const check = normalizeNickname(field.value)
  return <Input label={COPY.nicknameLabel} placeholder={COPY.nicknamePlaceholder} maxLength={MAX_FRIEND_NICKNAME} autoCorrect={false} returnKeyType="done" error={check.ok ? null : check.error} {...field} />
}

function NoteField({ userId }: { userId: string }) {
  const saved = usePersonalNoteStore((s) => s.notes[userId])
  const failed = usePersonalNoteStore((s) => Boolean(s.failed[userId]))
  const load = usePersonalNoteStore((s) => s.load)
  const field = useAutoSave(`note:${userId}`, saved ?? '', (value) => usePersonalNoteStore.getState().save(userId, value), COPY.noteSaveFailed)
  useEffect(() => {
    void load(userId)
  }, [userId, load])

  // Sem saber o que já está escrito, o campo não abre: salvar apagaria a nota.
  if (saved === undefined && failed) {
    return (
      <View style={styles.failed}>
        <Text style={styles.failedText}>{COPY.noteFailed}</Text>
        <Button title={COPY.retry} variant="secondary" onPress={() => void load(userId)} />
      </View>
    )
  }
  return (
    <Input
      label={COPY.noteLabel}
      placeholder={saved === undefined ? COPY.noteLoading : COPY.notePlaceholder}
      editable={saved !== undefined}
      maxLength={MAX_NOTE}
      multiline
      style={styles.note}
      {...field}
    />
  )
}

/** Embaixo do cartão de outra pessoa: o apelido que dou a ela (só amigo) e a minha nota. Só eu vejo. */
export function PersonalNotes({ profile }: { profile: ProfileData }) {
  const isMe = useAuthStore((s) => s.user?.id === profile.id)
  const friend = useFriendsStore((s) => relationOf(profile.id, s) === 'friend')
  if (isMe || profile.is_bot) return null
  return (
    <View key={profile.id} style={styles.box}>
      {friend ? <NicknameField userId={profile.id} /> : null}
      <NoteField userId={profile.id} />
      <View style={styles.privacy}>
        <Ionicons name="lock-closed" size={12} color={colors.textMuted} />
        <Text style={styles.privacyText}>{COPY.privacy}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  note: { minHeight: 72, maxHeight: 160, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  failed: { gap: spacing.sm },
  failedText: { color: colors.textMuted, fontSize: fontSize.sm },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  privacyText: { color: colors.textMuted, fontSize: fontSize.xs }
})
