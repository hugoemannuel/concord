import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { night } from '../../src/shared/theme/tokens'

// Letra de mão dos bilhetes (Caveat, licença OFL em assets/fonts; ADR 0094).
const FONTS = { Caveat: require('../../assets/fonts/Caveat.ttf') }

export default function AuthLayout() {
  // Sem a fonte ainda, o bilhete sai na letra do sistema por um instante.
  useFonts(FONTS)
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: night.bg } }} />
}
