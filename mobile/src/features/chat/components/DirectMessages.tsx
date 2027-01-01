import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { ThemePanel } from '../../appearance/components/ThemePanel'
import { useActivities } from '../../activity/hooks/useActivities'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { ConversationSummary } from '../api/conversations'
import { filterConversations, friendsWithoutConversation, peerIds } from '../lib/conversationList'
import { useConversationsStore } from '../store/conversationsStore'
import { ConversationMenuSheet } from './ConversationMenuSheet'
import { DmListHeader, type DmListState } from './DmListHeader'
import { DmRow } from './DmRow'
import { OfferedFriends } from './OfferedFriends'

export interface OpenConversationArgs {
  id: string
  title: string
  type: 'dm' | 'group'
}

interface DirectMessagesProps {
  onOpenConversation: (args: OpenConversationArgs) => void
  onOpenFriends: () => void
}

/** O status e a atividade de quem tem conversa comigo; devolve como reler o status. */
function usePeers(conversations: ConversationSummary[]): () => Promise<void> {
  const peers = peerIds(conversations).join(',')
  useActivities(peers.split(','))
  const read = useStableCallback(() => usePresenceStore.getState().load(peers.split(',').filter(Boolean)))
  useEffect(() => void read(), [peers, read])
  return read
}

/** `found`: quantas linhas a busca deixou (conversas e amigos sem conversa). */
function listState(status: string, total: number, found: number, searching: boolean): DmListState {
  if (searching) return found === 0 ? 'nothing' : 'filled'
  if (total > 0) return 'filled'
  return status === 'ready' ? 'empty' : 'loading'
}

/** Painel de DMs: busca, conversas (1 a 1 e grupos) com presença e amigos sem conversa na busca. */
export function DirectMessages({ onOpenConversation, onOpenFriends }: DirectMessagesProps) {
  const conversations = useConversationsStore((s) => s.conversations)
  const status = useConversationsStore((s) => s.status)
  const friends = useConversationsStore((s) => s.friends)
  const load = useConversationsStore((s) => s.load)
  const loadFriends = useConversationsStore((s) => s.loadFriends)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const [query, setQuery] = useState('')
  /** A conversa segurada (o menu dela aberto). */
  const [menu, setMenu] = useState<{ conversation: ConversationSummary; title: string } | null>(null)
  const readPresence = usePeers(conversations)

  // Quem lê ao entrar na conta e ao reconectar é o useUnreadLive; aqui, só se ele ainda não leu.
  useEffect(() => {
    if (useConversationsStore.getState().status === 'idle') void load()
  }, [load])

  const searching = query.trim() !== ''
  useEffect(() => {
    if (searching) void loadFriends()
  }, [searching, loadFriends])

  const visible = filterConversations(conversations, query, nicknames)
  const offered = friendsWithoutConversation(friends, conversations, query, nicknames)
  const openConversation = useStableCallback((c: ConversationSummary, title: string) => onOpenConversation({ id: c.id, title, type: c.type }))
  const openMenu = useStableCallback((conversation: ConversationSummary, title: string) => setMenu({ conversation, title }))
  const refreshControl = usePullToRefresh(() => Promise.all([load(), useFriendsStore.getState().load(), readPresence()]))

  if (status === 'error' && conversations.length === 0) {
    return (
      <View style={styles.centered}>
        <Banner message="Não foi possível carregar as conversas." />
        <Button title="Tentar de novo" onPress={() => void load()} variant="secondary" />
      </View>
    )
  }

  const state = listState(status, conversations.length, visible.length + offered.length, searching)
  return (
    <View style={styles.list}>
      <ThemePanel kind="side" />
      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
        ListHeaderComponent={<DmListHeader query={query} onQuery={setQuery} state={state} onOpenFriends={onOpenFriends} onOpenConversation={onOpenConversation} />}
        renderItem={({ item }) => <DmRow conversation={item} onOpen={openConversation} onMenu={openMenu} />}
        ListFooterComponent={<OfferedFriends friends={offered} onOpenConversation={onOpenConversation} />}
      />
      {menu ? <ConversationMenuSheet {...menu} onClose={() => setMenu(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bgPrimary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: colors.bgPrimary }
})
