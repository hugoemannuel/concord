import { Stack } from 'expo-router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AgendaSync } from '../../src/features/agenda/components/AgendaSync'
import { AnnouncementHost } from '../../src/features/announcements/components/AnnouncementHost'
import { ApoioGate } from '../../src/features/apoio/components/ApoioGate'
import { CreditosGate } from '../../src/features/creditos/components/CreditosGate'
import { PalpitesGate } from '../../src/features/palpites/components/PalpitesGate'
import { AppUpdateBanner } from '../../src/features/appUpdate/components/AppUpdateBanner'
import { BotsHost } from '../../src/features/botMessages/components/BotsHost'
import { CastigoHost } from '../../src/features/castigo/components/CastigoHost'
import { BoasVindasHost } from '../../src/features/boasvindas/components/BoasVindasHost'
import { WhatsNewGate } from '../../src/features/changelog/components/WhatsNewGate'
import { FestasHost } from '../../src/features/festas/components/FestasHost'
import { JoinRequestsSync } from '../../src/features/joinrequests/components/JoinRequestsSync'
import { NameVoteHost } from '../../src/features/namevote/components/NameVoteHost'
import { OfficialIntroHost } from '../../src/features/oficial/components/OfficialIntroHost'
import { RetrospectivaHost } from '../../src/features/retrospectiva/components/RetrospectivaHost'
import { PublishMatchHost } from '../../src/features/salinhasEmJogo/components/PublishMatchHost'
import { ReportsSync } from '../../src/features/reports/components/ReportsSync'
import { CallDock } from '../../src/features/call/components/CallDock'
import { LiveMini } from '../../src/features/call/components/LiveMini'
import { IncomingCallBanner } from '../../src/features/call/components/IncomingCallBanner'
import { callController } from '../../src/features/call/lib/callRuntime'
import { ConnectionBanner } from '../../src/features/connection/components/ConnectionBanner'
import { QuietWhileAuthorizing } from '../../src/features/oauth/components/QuietWhileAuthorizing'
import { EmailVerifyBanner } from '../../src/features/auth/components/EmailVerifyBanner'
import { BadgeUnlockToast } from '../../src/features/levels/components/BadgeUnlockToast'
import { BadgesModal } from '../../src/features/levels/components/BadgesModal'
import { BoostBanner } from '../../src/features/levels/components/BoostBanner'
import { useXpStatusEvents } from '../../src/features/levels/hooks/useXpStatusEvents'
import { LevelSceneOverlay } from '../../src/features/levels/components/LevelSceneOverlay'
import { LevelUpBanner } from '../../src/features/levels/components/LevelUpBanner'
import { ImageCropHost } from '../../src/features/profile/components/crop/ImageCropHost'
import { ImageEditorHost } from '../../src/features/imageEditor/components/ImageEditorHost'
import { SeasonalDecor, SeasonalLights } from '../../src/features/seasonal/components/SeasonalDecor'
import { ServerAccessSync } from '../../src/features/servers/components/ServerAccessSync'
import { ServerLevelUpOverlay } from '../../src/features/serverlevel/components/ServerLevelUpOverlay'
import { ServerProfileHost } from '../../src/features/serverprofile/components/ServerProfileHost'
import { XpEventBanner } from '../../src/features/xpEvents/components/XpEventBanner'
import { colors } from '../../src/shared/theme/tokens'
import { screenShell } from '../../src/shared/ui/ScreenShell'

// Coluna única como o app web/desktop (ADR 0007): a lista é a tela principal e o canal abre por cima.
export default function AppLayout() {
  useXpStatusEvents()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp, paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }}>
      <ConnectionBanner />
      {/* Chamada tocando com a tela de atender fechada. */}
      <IncomingCallBanner />
      <CastigoHost />
      <AppUpdateBanner />
      <EmailVerifyBanner />
      <XpEventBanner />
      {/* A chamada minimizada, em cima das outras telas (o início tem a barra dele). */}
      <CallDock onLeave={() => void callController.leave()} />
      <View style={{ flex: 1 }}>
        <Stack screenLayout={screenShell} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgPrimary } }} />
        <SeasonalLights />
      </View>
      {/* Neve, trenó e presentes, só com o tema de Natal (ADR 0101). */}
      <SeasonalDecor />
      {/* A transmissão que eu assisto continua numa miniatura fora da tela da chamada. */}
      <LiveMini />
      <LevelSceneOverlay />
      <ServerLevelUpOverlay />
      <LevelUpBanner />
      <BadgeUnlockToast />
      <BoostBanner />
      <BadgesModal />
      {/* Nada cobre o pedido de um programa para usar a conta (/autorizar, ADR 0130). */}
      <QuietWhileAuthorizing>
        {/* Campanha de apoio por Pix (coração dourado no trilho). */}
        <ApoioGate />
        {/* Saldo de pontos em tempo real e "Você ganhou um presente!". */}
        <CreditosGate />
        {/* Palpites das lives (prévia do time): o painel e o aviso de palpite aberto. */}
        <PalpitesGate />
        {/* As notas da versão nova, uma vez depois de atualizar (ADR 0066); só depois os anúncios (ADR 0092). */}
        <WhatsNewGate>
          <AnnouncementHost />
        </WhatsNewGate>
        {/* O dia de Natal e a virada do ano, em tela cheia, uma vez por conta (ADR 0123). */}
        <FestasHost />
        {/* A Retrospectiva do ano, em tela cheia, enquanto está aberta (ADR 0125). */}
        <RetrospectivaHost />
      </QuietWhileAuthorizing>
      {/* Pedidos de entrada em servidor do rank: lista da administração e aviso de aceito (#783). */}
      <JoinRequestsSync />
      {/* Servidor suspenso pela equipe (ADR 0154) e canal apagado com ele na tela. */}
      <ServerAccessSync />
      <ReportsSync />
      {/* Regras e perguntas de quem entra num servidor (ADR 0119). */}
      <QuietWhileAuthorizing>
        <BoasVindasHost />
        {/* A primeira vez no servidor oficial da Salinha (ADR 0144), antes das boas-vindas. */}
        <OfficialIntroHost />
        {/* A votação do novo nome, aberta pelo convite, pelas Novidades ou sozinha na primeira vez. */}
        <NameVoteHost />
      </QuietWhileAuthorizing>
      {/* Respostas dos bots aos comandos e botões, e o modal que um bot abre. */}
      <BotsHost />
      {/* Lembretes e mensagens agendadas (ADR 0116). */}
      <AgendaSync />
      {/* Publicar partida do Salinhas em Jogo, aberta de qualquer tela (#829). */}
      <PublishMatchHost />
      {/* Cartão, tag e nível dos servidores em tempo real. */}
      <ServerProfileHost />
      {/* "Editar imagem" das telas que escolhem foto. */}
      <ImageCropHost />
      {/* "Editar foto" dos anexos, antes de enviar. */}
      <ImageEditorHost />
    </View>
  )
}
