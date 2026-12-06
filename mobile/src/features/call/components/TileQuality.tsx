import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../../shared/theme/tokens'
import { isPoorQuality, qualityLabel } from '../lib/connectionQuality'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { QualityBars } from './QualityBars'

/** Barrinhas de conexão no canto do tile de alguém; só quando a conexão está ruim (no celular, o tile é pequeno). */
export function TileQuality({ userId, name }: { userId: string; name: string | null }) {
  const quality = useConnectionQualityStore((s) => s.byUser[userId])
  if (!quality || !isPoorQuality(quality)) return null
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={qualityLabel(quality, name)} style={styles.badge}>
      <QualityBars quality={quality} />
    </View>
  )
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, padding: spacing.xs, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.6)' }
})
