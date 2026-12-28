import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { LineChart } from '../../../shared/ui/chart/LineChart'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useAuthStore } from '../../auth/store/authStore'
import { rttMs } from '../../observability/lib/telemetrySample'
import { usePolling } from '../hooks/usePolling'
import { appendPing, averagePing, PING_SAMPLE_MS, pingText, type PingSample } from '../lib/callPing'
import { readActiveCall } from '../lib/callStatsSource'
import { qualityLabel } from '../lib/connectionQuality'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { StatList } from './StatList'

const clock = (time: string): string => (time ? new Date(time).toLocaleTimeString('pt-BR') : '')

/** "Conexão de voz": a qualidade da minha conexão e o ping do último minuto, medidos enquanto a folha está aberta. */
export function ConnectionSheet({ onClose }: { onClose: () => void }) {
  const [history, setHistory] = useState<PingSample[]>([])
  const quality = useConnectionQualityStore((s) => s.byUser[useAuthStore.getState().user?.id ?? ''])
  usePolling(readActiveCall, (report) => setHistory((h) => appendPing(h, { time: Date.now(), ms: report && rttMs(report) })), PING_SAMPLE_MS)
  const last = history[history.length - 1]?.ms ?? null
  return (
    <ModalSheet title="Conexão de voz" onClose={onClose}>
      <Text style={styles.text}>{qualityLabel(quality ?? 'unknown', null)}</Text>
      <LineChart title="Ping" unit="ms" times={history.map((s) => new Date(s.time).toISOString())} pointLabel={clock} series={[{ label: 'Ping', slot: 1, values: history.map((s) => s.ms) }]} />
      <StatList
        rows={[
          { label: 'Ping médio', value: pingText(averagePing(history), history) },
          { label: 'Último ping', value: pingText(last, history) }
        ]}
      />
      <Text style={styles.text}>Latência até o servidor de voz.</Text>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textMuted, fontSize: fontSize.sm } })
