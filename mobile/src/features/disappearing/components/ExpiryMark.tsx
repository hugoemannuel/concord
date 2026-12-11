import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { useNow } from '../hooks/useNow'
import { expiresInText } from '../lib/disappearing'

const REFRESH_MS = 30_000

function ExpiryClock({ expiresAt }: { expiresAt: string }) {
  const text = expiresInText(expiresAt, useNow(REFRESH_MS))
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={text}>
      <Ionicons name="time-outline" size={12} color={colors.textMuted} />
    </View>
  )
}

/** Relógio pequeno ao lado do horário da mensagem que some sozinha; o leitor de tela diz quando ("Some em 3 dias"). */
export function ExpiryMark({ expiresAt }: { expiresAt: string | null | undefined }) {
  if (!expiresAt) return null
  return <ExpiryClock expiresAt={expiresAt} />
}
