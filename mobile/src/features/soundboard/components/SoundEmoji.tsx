import { Ionicons } from '@expo/vector-icons'
import { Text } from 'react-native'
import { colors } from '../../../shared/theme/tokens'

/** O emoji escolhido para o som; sem ele, o ícone de nota (nunca um emoji de texto como ícone). */
export function SoundEmoji({ emoji, size }: { emoji?: string | null; size: number }) {
  if (emoji) return <Text style={{ fontSize: size }}>{emoji}</Text>
  return <Ionicons name="musical-note" size={size} color={colors.textBrand} />
}
