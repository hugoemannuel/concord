import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { sendCallInvites } from '../api/callInvites'
import { INVITE_COPY, resultText } from '../lib/callInviteCopy'
import { matchPeople, notInCall, serverInvitees, toggleAll, toggleOne, type Invitable } from '../lib/invitePeople'
import { sendInBatches, type InviteOutcome } from '../lib/sendInvites'
import { useParticipantsStore } from '../store/participantsStore'

const label = (p: Invitable): string => p.display_name || p.username

function PersonRow({ person, checked, onToggle }: { person: Invitable; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label(person)} onPress={onToggle} style={styles.row}>
      <Avatar name={label(person)} uri={person.avatar_url} size={32} />
      <View style={styles.names}>
        <Text style={styles.name} numberOfLines={1}>
          {label(person)}
        </Text>
        <Text style={styles.faint} numberOfLines={1}>
          @{person.username}
        </Text>
      </View>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? colors.textPositive : colors.textMuted} />
    </Pressable>
  )
}

function Section({ title, people, selected, onChange }: { title: string; people: Invitable[]; selected: string[]; onChange: (next: string[]) => void }) {
  if (people.length === 0) return null
  const ids = people.map((p) => p.id)
  const all = ids.every((id) => selected.includes(id))
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Pressable accessibilityRole="button" onPress={() => onChange(toggleAll(selected, ids))} style={styles.link}>
          <Text style={styles.linkText}>{all ? INVITE_COPY.unselectAll : INVITE_COPY.selectAll}</Text>
        </Pressable>
      </View>
      {people.map((p) => (
        <PersonRow key={p.id} person={p} checked={selected.includes(p.id)} onToggle={() => onChange(toggleOne(selected, p.id))} />
      ))}
    </View>
  )
}

function Results({ outcome, people, onMore }: { outcome: InviteOutcome; people: Invitable[]; onMore: () => void }) {
  const nameOf = (id: string): string => {
    const p = people.find((x) => x.id === id)
    return p ? label(p) : id
  }
  return (
    <View style={styles.body}>
      <Text style={styles.summary}>{outcome.summary}</Text>
      {outcome.results.map((r) => (
        <View key={r.user_id} style={styles.resultRow}>
          <Text style={styles.name} numberOfLines={1}>
            {nameOf(r.user_id)}
          </Text>
          <Text style={r.status === 'sent' ? styles.sent : styles.faint}>{resultText(r.status)}</Text>
        </View>
      ))}
      <Button title={INVITE_COPY.inviteMore} variant="secondary" onPress={onMore} />
    </View>
  )
}

/** Amigos e membros do servidor da call (sem quem já está nela), com busca e marcação em lote. */
function usePeople(serverId: string, term: string): { friends: Invitable[]; members: Invitable[]; all: Invitable[] } {
  const meId = useAuthStore((s) => s.user?.id)
  const friendList = useFriendsStore((s) => s.friends)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const memberList = useServerMembersStore((s) => s.byServer[serverId])
  const people = useParticipantsStore((s) => s.people)
  useEffect(() => {
    if (useFriendsStore.getState().status === 'idle') void useFriendsStore.getState().load()
    void useServerMembersStore.getState().load(serverId)
  }, [serverId])
  return useMemo(() => {
    const realNames = new Map(friendList.map((f) => [f.id, f.display_name]))
    const inCall = new Set(people.map((p) => p.id))
    const friends = notInCall(withFriendNicknames(friendList, nicknames), inCall)
    const members = notInCall(serverInvitees(memberList ?? [], friendList.map((f) => f.id), meId), inCall)
    return { friends: matchPeople(friends, term, realNames), members: matchPeople(members, term), all: [...friends, ...members] }
  }, [people, friendList, memberList, meId, term, nicknames])
}

/** "Convidar para a call": marca amigos e membros e manda o convite na DM de cada um (vira o cartão com "Abrir"). */
export function CallInviteSheet({ callId, serverId, onClose }: { callId: string; serverId: string; onClose: () => void }) {
  const [term, setTerm] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [sending, setSending] = useState(false)
  const [outcome, setOutcome] = useState<InviteOutcome | null>(null)
  const { friends, members, all } = usePeople(serverId, term)

  const send = async (): Promise<void> => {
    setSending(true)
    setOutcome(await sendInBatches(selected, (ids) => sendCallInvites(callId, ids)))
    setSending(false)
  }
  const more = (): void => {
    setOutcome(null)
    setSelected([])
  }

  return (
    <ModalSheet title={INVITE_COPY.sheetTitle} onClose={onClose}>
      {outcome ? (
        <Results outcome={outcome} people={all} onMore={more} />
      ) : (
        <View style={styles.body}>
          <TextInput accessibilityLabel={INVITE_COPY.searchLabel} placeholder={INVITE_COPY.searchLabel} placeholderTextColor={colors.textFaint} value={term} onChangeText={setTerm} style={styles.search} />
          {all.length === 0 ? <Text style={styles.empty}>{INVITE_COPY.noPeople}</Text> : null}
          {all.length > 0 && friends.length + members.length === 0 ? <Text style={styles.empty}>{INVITE_COPY.noMatches}</Text> : null}
          <Section title={INVITE_COPY.friendsSection} people={friends} selected={selected} onChange={setSelected} />
          <Section title={INVITE_COPY.membersSection} people={members} selected={selected} onChange={setSelected} />
          {selected.length > 0 ? <Text style={styles.faint}>{INVITE_COPY.selectedCount(selected.length)}</Text> : null}
          <Button title={sending ? INVITE_COPY.sending : INVITE_COPY.send} onPress={() => void send()} disabled={sending || selected.length === 0} />
        </View>
      )}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface, color: colors.textStrong, fontSize: fontSize.md },
  section: { gap: spacing.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm },
  linkText: { color: colors.textLink, fontSize: fontSize.sm },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  names: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md },
  faint: { color: colors.textMuted, fontSize: fontSize.sm },
  sent: { color: colors.textPositive, fontSize: fontSize.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.lg },
  summary: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  resultRow: { gap: 2 }
})
