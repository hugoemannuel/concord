import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { useAuthStore } from '../../auth/store/authStore'
import { useProposalBoard } from '../hooks/useProposalBoard'
import { boardColumns } from '../lib/boardView'
import { useProposalStore } from '../store/proposalStore'
import { BoardConfirms } from './BoardConfirms'
import { BoardPager } from './BoardPager'
import { SearchField } from './SearchField'

interface BoardTabProps {
  showRejected: boolean
  onOpen: (id: string) => void
  onCreate: () => void
}

/** Abrir o quadro zera o selo; sair marca de novo o que chegou enquanto estava aqui. */
function useBoardVisit(): void {
  useEffect(() => {
    const { fetchProposals, markSeen } = useProposalStore.getState()
    void fetchProposals()
    markSeen()
    return () => useProposalStore.getState().markSeen()
  }, [])
}

/** O quadro: busca, colunas e a proposta nova. */
export function BoardTab({ showRejected, onOpen, onCreate }: BoardTabProps) {
  const proposals = useProposalStore((s) => s.proposals)
  const loaded = useProposalStore((s) => s.loaded)
  const failed = useProposalStore((s) => s.failed)
  const meId = useAuthStore((s) => s.user?.id ?? null)
  const board = useProposalBoard(meId)
  const [query, setQuery] = useState('')
  const columns = useMemo(() => boardColumns(proposals, query, showRejected), [proposals, query, showRejected])
  useBoardVisit()

  if (!loaded) {
    return (
      <View style={styles.center}>
        {failed ? <LoadFailed text="Não foi possível carregar as propostas." onRetry={() => void useProposalStore.getState().fetchProposals()} /> : <ActivityIndicator accessibilityLabel="Carregando" color={colors.brand} />}
      </View>
    )
  }
  return (
    <View style={styles.fill}>
      <SearchField label="Buscar propostas" value={query} onChange={setQuery} />
      <BoardPager columns={columns} query={query.trim()} board={board} onOpen={onOpen} />
      <View style={styles.footer}>
        <Button title="Nova proposta" onPress={onCreate} />
      </View>
      <BoardConfirms board={board} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md }
})
