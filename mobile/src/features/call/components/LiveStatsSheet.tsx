import { useRef, useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { usePolling } from '../hooks/usePolling'
import { readActiveScreen } from '../lib/callStatsSource'
import { liveStatsView, type LiveSample, type LiveStatsView } from '../lib/liveStats'
import { StatList } from './StatList'

interface LiveStatsSheetProps {
  userId: string
  /** A minha transmissão (o que estou mandando) ou a de alguém (o que estou recebendo). */
  local: boolean
  onClose: () => void
}

/** Os números da transmissão, atualizados a cada segundo enquanto a folha está aberta. */
export function LiveStatsSheet({ userId, local, onClose }: LiveStatsSheetProps) {
  const [view, setView] = useState<LiveStatsView | null>(null)
  const before = useRef<LiveSample | null>(null)
  usePolling(
    () => readActiveScreen(userId, local),
    (input) => {
      const next = liveStatsView(local, input, before.current)
      before.current = next.sample
      setView(next.view)
    },
    1000
  )
  return (
    <ModalSheet title="Estatísticas da transmissão" onClose={onClose}>
      <Text style={styles.what}>{local ? 'Sua transmissão' : 'Recebendo'}</Text>
      {view === null || view.status ? <Text style={styles.status}>{view?.status ?? 'Medindo…'}</Text> : null}
      <StatList rows={view?.rows ?? []} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  what: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  status: { color: colors.textMuted, fontSize: fontSize.sm }
})
