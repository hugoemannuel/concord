import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { night } from '../../src/shared/theme/tokens'
import { screenShell } from '../../src/shared/ui/ScreenShell'

// Letra de mão dos bilhetes (Caveat, licença OFL em assets/fonts; ADR 0094).
const FONTS = { Caveat: require('../../assets/fonts/Caveat.ttf') }

export default function AuthLayout() {
  // Sem a fonte ainda, o bilhete sai na letra do sistema por um instante.
  useFonts(FONTS)
  return (
    <>
      {/* Aqui é sempre noite, mesmo com o app no tema claro. */}
      <StatusBar style="light" />
      <Stack screenLayout={screenShell} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: night.bg } }} />
    </>
  )
}
