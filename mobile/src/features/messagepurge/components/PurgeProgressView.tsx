import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { PurgeProgress } from '../api/messagePurge'
import { progressText } from '../lib/purgeScope'

/** "Apagando suas mensagens…" com a barra; fechar não cancela a limpeza. */
export function PurgeProgressView({ progress, notice, onClose }: { progress: PurgeProgress; notice?: string | null; onClose: () => void }) {
  const { remaining, total } = progress
  const pct = total ? Math.round(((total - remaining) / total) * 100) : 0
  return (
    <View style={styles.body}>
      {notice ? <Text style={styles.muted}>{notice}</Text> : null}
      <Text style={styles.title}>Apagando suas mensagens…</Text>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={styles.track}>
        <View style={[styles.bar, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.muted}>{progressText(remaining, total)}. Pode levar alguns minutos; dá para fechar esta janela.</Text>
      <Button title="Fechar" variant="secondary" onPress={onClose} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.1)' },
  bar: { height: '100%', backgroundColor: colors.textStrong },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
