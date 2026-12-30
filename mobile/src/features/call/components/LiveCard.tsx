import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { useDoublePress } from '../hooks/useDoublePress'
import { DrawCanvas } from './DrawCanvas'
import { LiveStatsSheet } from './LiveStatsSheet'
import { ScreenWatchers } from './ScreenWatchers'
import { StreamAudio } from './StreamAudio'

interface LiveCardProps {
  /** Nome de quem transmite. */
  name: string
  userId: string
  onStop: () => void
  onFullscreen?: () => void
  /** Desenha a transmissão (o componente do LiveKit entra por aqui; nos testes é um falso). */
  renderScreen: (userId: string) => ReactNode
}

/** A transmissão que estou assistindo, grande, no topo da chamada: quem mais assiste, tela cheia, o som dela e parar. */
export function LiveCard({ name, userId, onStop, onFullscreen, renderScreen }: LiveCardProps) {
  const { width, height } = useWindowDimensions()
  const [stats, setStats] = useState(false)
  const onPress = useDoublePress(undefined, onFullscreen)
  return (
    <View>
      <View style={[styles.video, { height: Math.min((width * 9) / 16, height * 0.4) }]}>
        {/* Dois toques abrem em tela cheia; para o leitor de tela há o botão. */}
        <Pressable accessible={false} testID="live-video" disabled={!onPress} onPress={onPress} style={StyleSheet.absoluteFill}>
          {renderScreen(userId)}
        </Pressable>
        <DrawCanvas sharerId={userId} />
        <View pointerEvents="none" style={styles.watchers}>
          <ScreenWatchers sharerId={userId} />
        </View>
        {onFullscreen ? (
          <View style={styles.full}>
            <IconButton icon="expand" label="Tela cheia" onMedia onPress={onFullscreen} />
          </View>
        ) : null}
      </View>
      <View style={styles.bar}>
        <Text style={styles.text} numberOfLines={1}>
          Assistindo a {name}
        </Text>
        <IconButton icon="stats-chart-outline" label="Estatísticas da transmissão" onPress={() => setStats(true)} />
        <Button title="Parar de assistir" variant="secondary" onPress={onStop} />
      </View>
      <View style={styles.audio}>
        <StreamAudio userId={userId} />
      </View>
      {stats ? <LiveStatsSheet userId={userId} local={false} onClose={() => setStats(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  video: { width: '100%', backgroundColor: '#000' },
  watchers: { position: 'absolute', top: spacing.sm, left: spacing.sm },
  full: { position: 'absolute', right: spacing.xs, bottom: spacing.xs, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.55)' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, padding: spacing.sm, backgroundColor: colors.bgSurface },
  audio: { paddingHorizontal: spacing.sm, backgroundColor: colors.bgSurface },
  text: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
