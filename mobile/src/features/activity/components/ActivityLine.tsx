import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { activityLine } from '../lib/listeningProgress'
import { useActivityStore } from '../store/activityStore'

const LINE_ICON = {
  game: 'game-controller',
  app: 'code-slash',
  listening: 'musical-notes'
} as const

/**
 * Linha curta embaixo do nome nas listas: o jogo (controle), app (código) ou a música (nota). Sem atividade, o `fallback`
 * (o @ ou o "Pedido recebido" de antes). Quem chama é que lê a atividade (useActivities).
 */
export function ActivityLine({ userId, fallback = null }: { userId: string; fallback?: ReactNode }) {
  const line = activityLine(useActivityStore((s) => s.byUser[userId]))
  if (!line) return <>{fallback}</>
  return (
    <View accessible accessibilityLabel={line.spoken} style={styles.line}>
      <Ionicons name={LINE_ICON[line.kind]} size={12} color={colors.textMuted} />
      <Text numberOfLines={1} style={styles.text}>
        {line.text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  text: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs }
})
