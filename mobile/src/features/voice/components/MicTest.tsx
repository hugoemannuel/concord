import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { useMicTest, type MicTestPhase } from '../hooks/useMicTest'

const SEGMENTS = 24
const SEGMENT_IDS = Array.from({ length: SEGMENTS }, (_, i) => i)

const HINTS: Record<MicTestPhase, string> = {
  idle: 'Grave uma frase e ouça como a sua voz chega para os outros.',
  recording: 'Fale alguma coisa e toque em Parar para ouvir.',
  playing: 'Tocando a sua voz…'
}

function LevelMeter({ level }: { level: number }) {
  const lit = Math.round(level * SEGMENTS)
  return (
    <View accessible accessibilityLabel="Nível do microfone" accessibilityValue={{ min: 0, max: 100, now: Math.round(level * 100) }} style={styles.meter}>
      {SEGMENT_IDS.map((i) => (
        <View key={i} style={[styles.segment, i < lit && styles.lit]} />
      ))}
    </View>
  )
}

/** "Teste do microfone": grava, mostra o nível e toca de volta. Na chamada o microfone já está em uso. */
export function MicTest() {
  const { phase, level, start, stop } = useMicTest()
  const busy = useCallSessionStore((s) => isInCall(s))
  const idle = phase === 'idle'
  return (
    <SettingsBlock title="Teste do microfone" hint={busy ? 'Saia da chamada para testar o microfone.' : HINTS[phase]}>
      <View style={styles.row}>
        <Button title={idle ? 'Testar' : 'Parar'} variant="secondary" disabled={busy && idle} onPress={() => void (idle ? start() : stop())} />
        <LevelMeter level={level} />
      </View>
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  meter: { flex: 1, height: 24, flexDirection: 'row', justifyContent: 'space-between' },
  segment: { width: 4, height: '100%', borderRadius: radius.pill, backgroundColor: colors.bgAccent },
  lit: { backgroundColor: colors.greenStrong }
})
