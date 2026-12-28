import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { PendingJoinRequest } from '../api/joinRequests'
import { acceptRequest, refuseRequest } from '../lib/joinRequestDecisions'
import { useJoinRequestsStore } from '../store/joinRequestsStore'
import { useOpenProfile } from '../../profile/hooks/useOpenProfile'
import { JoinRequestRow } from './JoinRequestRow'

/** Carrega a lista ao abrir e de novo a cada "Tentar de novo". */
function usePendingList(serverId: string) {
  const requests = useJoinRequestsStore((s) => s.pending[serverId])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    useJoinRequestsStore.getState().load(serverId).catch(() => setFailed(true))
  }, [serverId, attempt])
  const retry = (): void => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }
  return { requests, failed, retry }
}

/** Configurações › Pedidos de entrada (cópia adaptada do desktop): quem viu o servidor no rank e pediu para entrar. */
export function JoinRequestsSection({ serverId }: { serverId: string }) {
  const { requests, failed, retry } = usePendingList(serverId)
  const openProfile = useOpenProfile()
  const [busyId, setBusyId] = useState<string | null>(null)
  const answer = async (fn: typeof acceptRequest, r: PendingJoinRequest): Promise<void> => {
    setBusyId(r.id)
    await fn(serverId, r)
    setBusyId(null)
  }
  if (failed) {
    return (
      <View style={styles.inline}>
        <Text style={styles.muted}>Não foi possível carregar os pedidos de entrada.</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
          <Text style={styles.link}>Tentar de novo</Text>
        </Pressable>
      </View>
    )
  }
  if (!requests) return <ActivityIndicator color={colors.textMuted} accessibilityLabel="Carregando pedidos de entrada" />
  const now = Date.now()
  return (
    <View style={styles.inline}>
      <Text style={styles.intro}>Pessoas que viram o servidor no rank global e pediram para entrar.</Text>
      {requests.length === 0 ? (
        <Text style={styles.muted}>Nenhum pedido de entrada no momento.</Text>
      ) : (
        <View style={styles.list}>
          {requests.map((r) => (
            <JoinRequestRow key={r.id} serverId={serverId} request={r} busy={busyId === r.id} now={now} onAccept={() => void answer(acceptRequest, r)} onRefuse={() => void answer(refuseRequest, r)} onOpenProfile={() => openProfile(r.user_id)} />
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  inline: { gap: spacing.md },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  retry: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  link: { color: colors.textBrand, fontSize: fontSize.sm, fontWeight: '700' },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' }
})
