import { Stack } from 'expo-router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AgendaSync } from '../../src/features/agenda/components/AgendaSync'
import { AnnouncementHost } from '../../src/features/announcements/components/AnnouncementHost'
import { ApoioGate } from '../../src/features/apoio/components/ApoioGate'
import { AppUpdateBanner } from '../../src/features/appUpdate/components/AppUpdateBanner'
import { BotsHost } from '../../src/features/botMessages/components/BotsHost'
import { BoasVindasHost } from '../../src/features/boasvindas/components/BoasVindasHost'
import { FestasHost } from '../../src/features/festas/components/FestasHost'
import { JoinRequestsSync } from '../../src/features/joinrequests/components/JoinRequestsSync'
import { ReportsSync } from '../../src/features/reports/components/ReportsSync'
import { BadgesModal } from '../../src/features/levels/components/BadgesModal'
import { BoostBanner } from '../../src/features/levels/components/BoostBanner'
import { LevelSceneOverlay } from '../../src/features/levels/components/LevelSceneOverlay'
import { LevelUpBanner } from '../../src/features/levels/components/LevelUpBanner'
import { XpEventBanner } from '../../src/features/xpEvents/components/XpEventBanner'
import { colors } from '../../src/shared/theme/tokens'
import { OfflineBanner } from '../../src/shared/ui/OfflineBanner'
import { ToastHost } from '../../src/shared/ui/ToastHost'

// Coluna única como o app web/desktop (ADR 0007): a lista é a tela principal e o canal abre por cima.
export default function AppLayout() {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <OfflineBanner />
      <AppUpdateBanner />
      <XpEventBanner />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgPrimary } }} />
      <LevelSceneOverlay />
      <LevelUpBanner />
      <BoostBanner />
      <BadgesModal />
      {/* Campanha de apoio por Pix (coração dourado no trilho). */}
      <ApoioGate />
      {/* Novidades que abrem uma vez por aparelho (ADR 0092). */}
      <AnnouncementHost />
      {/* O dia de Natal e a virada do ano, em tela cheia, uma vez por conta (ADR 0123). */}
      <FestasHost />
      {/* Pedidos de entrada em servidor do rank: lista da administração e aviso de aceito (#783). */}
      <JoinRequestsSync />
      <ReportsSync />
      {/* Regras e perguntas de quem entra num servidor (ADR 0119). */}
      <BoasVindasHost />
      {/* Respostas dos bots aos comandos e botões, e o modal que um bot abre. */}
      <BotsHost />
      {/* Lembretes e mensagens agendadas (ADR 0116). */}
      <AgendaSync />
      <ToastHost />
    </View>
  )
}
