import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { AgendaRow } from '../../agenda/components/AgendaRow'
import { useAuthStore } from '../../auth/store/authStore'
import { friendRequestsLabel } from '../../friends/lib/friendLists'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { CreateGroupButton } from '../../groupDm/components/GroupButtons'
import { SalinhasRow } from '../../salinhasEmJogo/components/SalinhasRow'
import { ConversationRow } from './ConversationRow'
import type { OpenConversationArgs } from './DirectMessages'
import { DmSearch } from './DmSearch'

/** Por que a lista está sem linhas: carregando, sem conversas ou a busca não achou. */
export type DmListState = 'loading' | 'empty' | 'nothing' | 'filled'

const NOTES: Partial<Record<DmListState, string>> = { empty: 'Você ainda não tem conversas.', nothing: 'Nada encontrado.' }

function DmNote({ state }: { state: DmListState }) {
  if (state === 'loading') return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.loading} />
  return NOTES[state] ? <Text style={styles.note}>{NOTES[state]}</Text> : null
}

interface DmListHeaderProps {
  query: string
  onQuery: (query: string) => void
  state: DmListState
  onOpenFriends: () => void
  onOpenConversation: (args: OpenConversationArgs) => void
}

/** O topo do painel de DMs: busca, os atalhos (Amigos com os pedidos à espera) e o título da lista. */
export function DmListHeader({ query, onQuery, state, onOpenFriends, onOpenConversation }: DmListHeaderProps) {
  const myId = useAuthStore((s) => s.user?.id)
  const requests = useFriendsStore((s) => s.pending.filter((p) => p.direction === 'incoming').length)
  return (
    <View>
      <DmSearch value={query} onChangeText={onQuery} />
      <ConversationRow title="Amigos" icon="people" unread={requests} unreadText={friendRequestsLabel(requests)} onPress={onOpenFriends} />
      <AgendaRow />
      <SalinhasRow />
      <View style={styles.sectionRow}>
        <Text style={styles.section}>Mensagens diretas</Text>
        <CreateGroupButton myId={myId} onOpenConversation={onOpenConversation} />
      </View>
      <DmNote state={state} />
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: spacing.xs },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  loading: { paddingVertical: spacing.xl },
  note: { color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.md }
})
