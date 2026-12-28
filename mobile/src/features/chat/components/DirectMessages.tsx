import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import { friendRequestsLabel } from '../../friends/lib/friendLists'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { useActivities } from '../../activity/hooks/useActivities'
import { getOrCreateConversationWith, type ConversationPerson, type ConversationSummary } from '../api/conversations'
import { filterConversations, friendsWithoutConversation, peerIds } from '../lib/conversationList'
import { useConversationsStore } from '../store/conversationsStore'
import { friendName } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { ConversationMenuSheet } from './ConversationMenuSheet'
import { ConversationRow } from './ConversationRow'
import { DmRow } from './DmRow'
import { DmSearch } from './DmSearch'
import { AgendaRow } from '../../agenda/components/AgendaRow'
import { SalinhasRow } from '../../salinhasEmJogo/components/SalinhasRow'
import { CreateGroupButton } from '../../groupDm/components/GroupButtons'

export interface OpenConversationArgs {
  id: string
  title: string
  type: 'dm' | 'group'
}

interface DirectMessagesProps {
  onOpenConversation: (args: OpenConversationArgs) => void
  onOpenFriends: () => void
}

/** Painel de DMs: busca, conversas (1 a 1 e grupos) com presença e amigos sem conversa na busca. */
export function DirectMessages({ onOpenConversation, onOpenFriends }: DirectMessagesProps) {
  const myId = useAuthStore((s) => s.user?.id)
  const conversations = useConversationsStore((s) => s.conversations)
  const status = useConversationsStore((s) => s.status)
  const friends = useConversationsStore((s) => s.friends)
  const load = useConversationsStore((s) => s.load)
  const loadFriends = useConversationsStore((s) => s.loadFriends)
  const loadPresence = usePresenceStore((s) => s.load)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  /** Pedidos de amizade que esperam a minha resposta. */
  const requests = useFriendsStore((s) => s.pending.filter((p) => p.direction === 'incoming').length)
  const [query, setQuery] = useState('')
  /** A conversa segurada (o menu dela aberto). */
  const [menu, setMenu] = useState<{ conversation: ConversationSummary; title: string } | null>(null)
  const [openFailed, setOpenFailed] = useState(false)

  // Quem lê ao entrar na conta e ao reconectar é o useUnreadLive; aqui, só se ele ainda não leu.
  useEffect(() => {
    if (useConversationsStore.getState().status === 'idle') void load()
  }, [load])

  const peers = peerIds(conversations).join(',')
  useActivities(peers ? peers.split(',') : [])
  useEffect(() => {
    if (peers) void loadPresence(peers.split(','))
  }, [peers, loadPresence])

  useEffect(() => {
    if (query.trim()) void loadFriends()
  }, [query, loadFriends])

  const visible = filterConversations(conversations, query, nicknames)
  const offered = friendsWithoutConversation(friends, conversations, query, nicknames)

  const openConversation = useStableCallback((c: ConversationSummary, title: string) => onOpenConversation({ id: c.id, title, type: c.type }))
  const openMenu = useStableCallback((conversation: ConversationSummary, title: string) => setMenu({ conversation, title }))
  const refreshControl = usePullToRefresh(() => Promise.all([load(), useFriendsStore.getState().load(), loadPresence(peers.split(',').filter(Boolean))]))

  async function openFriend(friend: ConversationPerson): Promise<void> {
    setOpenFailed(false)
    try {
      const { id } = await getOrCreateConversationWith(friend.id)
      onOpenConversation({ id, title: friendName(friend, nicknames), type: 'dm' })
    } catch {
      setOpenFailed(true)
    }
  }

  if (status === 'error' && conversations.length === 0) {
    return (
      <View style={styles.centered}>
        <Banner message="Não foi possível carregar as conversas." />
        <Button title="Tentar de novo" onPress={() => void load()} variant="secondary" />
      </View>
    )
  }

  const loading = conversations.length === 0 && (status === 'idle' || status === 'loading')
  const empty = status === 'ready' && conversations.length === 0 && !query.trim()
  const nothingFound = !!query.trim() && visible.length === 0 && offered.length === 0

  return (
    <>
      <FlatList
        style={styles.list}
        data={visible}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View>
            <DmSearch value={query} onChangeText={setQuery} />
            <ConversationRow title="Amigos" icon="people" unread={requests} unreadText={friendRequestsLabel(requests)} onPress={onOpenFriends} />
            <AgendaRow />
            <SalinhasRow />
            <View style={styles.sectionRow}>
              <Text style={styles.section}>Mensagens diretas</Text>
              <CreateGroupButton myId={myId} onOpenConversation={onOpenConversation} />
            </View>
            {loading ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.loading} /> : null}
            {empty ? <Text style={styles.note}>Você ainda não tem conversas.</Text> : null}
            {nothingFound ? <Text style={styles.note}>Nada encontrado.</Text> : null}
          </View>
        }
        renderItem={({ item }) => <DmRow conversation={item} onOpen={openConversation} onMenu={openMenu} />}
        ListFooterComponent={
          offered.length > 0 || openFailed ? (
            <View>
              {offered.length > 0 ? <Text style={styles.section}>Amigos</Text> : null}
              {offered.map((friend) => (
                <ConversationRow
                  key={friend.id}
                  title={friendName(friend, nicknames)}
                  avatarUri={friend.avatar_url}
                  decorationUrl={friend.avatar_decoration_url}
                  onPress={() => void openFriend(friend)}
                />
              ))}
              {openFailed ? <Banner message="Não foi possível abrir a conversa." /> : null}
            </View>
          ) : undefined
        }
      />
      {menu ? <ConversationMenuSheet {...menu} onClose={() => setMenu(null)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bgPrimary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: colors.bgPrimary },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: spacing.xs },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  loading: { paddingVertical: spacing.xl },
  note: { color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.md }
})
