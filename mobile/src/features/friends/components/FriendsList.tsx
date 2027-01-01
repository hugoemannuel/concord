import { ActivityIndicator, SectionList, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { FriendsActivity } from '../../activity/components/FriendsActivity'
import { useFriendSections, type FriendSectionsState } from '../hooks/useFriendSections'
import type { FriendListTab } from '../lib/friendSections'
import { ActiveNow } from './ActiveNow'
import { FriendItemRow, type FriendHandlers } from './FriendItemRow'

/** Os textos do desktop. */
const EMPTY: Record<FriendListTab, string> = {
  online: 'Nenhum amigo online agora. Volte mais tarde!',
  all: 'Você ainda não tem amigos. Mande um pedido em "Adicionar amigo".',
  pending: 'Não há pedidos de amizade pendentes. Que tal mandar um?',
  blocked: 'Você não bloqueou ninguém. Quem você bloquear aparece aqui.'
}

function ListEmpty({ tab, state }: { tab: FriendListTab; state: FriendSectionsState }) {
  if (state.loading) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.loading} />
  // Falhou e não veio nada: quem fala é o aviso de cima, não um "você não tem amigos".
  if (state.failed && state.empty) return null
  return <Text style={styles.empty}>{state.empty ? EMPTY[tab] : 'Nada encontrado.'}</Text>
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.failed}>
      <Banner message="Não foi possível carregar os amigos." />
      <Button title="Tentar de novo" onPress={onRetry} variant="secondary" />
    </View>
  )
}

/** Uma aba da tela de Amigos: as pessoas em seções; em Online, também a atividade e quem está em canais de voz. */
export function FriendsList({ tab, query, on }: { tab: FriendListTab; query: string; on: FriendHandlers }) {
  const state = useFriendSections(tab, query)
  const refreshControl = usePullToRefresh(state.reload)
  const extras = tab === 'online' && !query.trim() && !state.loading
  return (
    <SectionList
      testID="lista-de-amigos"
      sections={state.sections}
      keyExtractor={(item) => `${item.kind}:${item.person.id}`}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickySectionHeadersEnabled={false}
      refreshControl={refreshControl}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => <FriendItemRow item={item} on={on} />}
      renderSectionHeader={({ section }) => (
        <Text accessibilityRole="header" style={styles.section}>
          {`${section.title} — ${section.data.length}`}
        </Text>
      )}
      ListHeaderComponent={
        <>
          {state.failed ? <LoadFailed onRetry={() => void state.reload()} /> : null}
          {extras ? <FriendsActivity friends={state.friends} onOpenFriend={on.message} /> : null}
          {extras && state.friends.length > 0 ? <ActiveNow friends={state.friends} /> : null}
        </>
      }
      ListEmptyComponent={<ListEmpty tab={tab} state={state} />}
    />
  )
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xs },
  loading: { padding: spacing.xl },
  empty: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center', padding: spacing.xl },
  failed: { alignItems: 'center', gap: spacing.md, padding: spacing.xl }
})
