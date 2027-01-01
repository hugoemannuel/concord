import { RouterProvider } from 'react-router-dom'
import router from './router'
import Background from '../shared/ui/Background'
import ToastContainer from '../shared/ui/ToastContainer'
import BackgroundBridge from './BackgroundBridge'
import PerfBridge from './PerfBridge'
import WindowActivityBridge from './WindowActivityBridge'
import OverlayBridge from '../features/overlay/components/OverlayBridge'
import GameActivityBridge from '../features/activity/components/GameActivityBridge'
import MusicActivityBridge from '../features/activity/components/MusicActivityBridge'
import UpdateBridge from '../features/updates/components/UpdateBridge'
import NoticeStack from '../features/updates/components/NoticeStack'
import SandboxNotice from '../features/updates/components/SandboxNotice'
import AutoUpdateUnavailableNotice from '../features/updates/components/AutoUpdateUnavailableNotice'
import UpdateCallBridge from '../features/updates/components/UpdateCallBridge'
import ReleaseGate from '../features/updates/components/ReleaseGate'
import AnnouncementGate from '../features/announcements/components/AnnouncementGate'
import NameVoteGate from '../features/namevote/components/NameVoteGate'
import ApoioGate from '../features/apoio/components/ApoioGate'
import QuietWhileAuthorizing from '../features/oauth/components/QuietWhileAuthorizing'
import FestasGate from '../features/festas/components/FestasGate'
import RetrospectivaGate from '../features/retrospectiva/components/RetrospectivaGate'
import CreditosGate from '../features/creditos/components/CreditosGate'
import PalpitesGate from '../features/palpites/components/PalpitesGate'
import UserContextMenu from '../features/profile/components/UserContextMenu'
import ImageContextMenu from '../features/chat/components/ImageContextMenu'
import ReactionLimitModal from '../features/chat/components/ReactionLimitModal'
import SuperReactionBursts from '../features/chat/components/SuperReactionBursts'
import UserProfileCard from '../features/profile/components/UserProfileCard'
import UserProfileModal from '../features/profile/components/UserProfileModal'
import CopyProfileHost from '../features/profile/components/CopyProfileHost'
import NoteMusicHost from '../features/noteMusic/components/NoteMusicHost'
import FriendActionsHost from '../features/friends/components/FriendActionsHost'
import SettingsScreen from '../features/settings/components/SettingsScreen'
import { ThemeEditorHost } from '../features/appearance/components/ThemeEditorHost'
import { ThemeBackdrop } from '../features/appearance/components/ThemeBackdrop'
import { SeasonalDecor } from '../features/seasonal/components/SeasonalDecor'
import ServerCardHost from '../features/serverprofile/components/ServerCardHost'
import ServerSettingsScreen from '../features/servers/components/ServerSettingsScreen'
import ModerationHost from '../features/call/components/ModerationHost'
import ImageEditorHost from '../features/imageEditor/components/ImageEditorHost'
import StreamJoinHost from './StreamJoinHost'
import TitleBar from '../shared/ui/TitleBar'
import TitleBarServerSlot from './TitleBarServerSlot'
import WebNotificationBridge from '../features/notifications/components/WebNotificationBridge'
import WebLeaveGuard from '../features/call/components/WebLeaveGuard'
import CallPresenceBridge from '../features/call/components/CallPresenceBridge'
import LiveTelemetryBridge from '../features/observability/components/LiveTelemetryBridge'
import { IS_WEB } from '../shared/lib/config'
import { currentPlatform, hasCustomTitleBar } from '../shared/lib/titleBar'

const customTitleBar = hasCustomTitleBar(currentPlatform())

function App(): React.JSX.Element {
  return (
    <>
      <Background />
      <ThemeBackdrop />
      <SeasonalDecor />
      <ToastContainer />
      <WindowActivityBridge />
      <CallPresenceBridge />
      <LiveTelemetryBridge />
      {IS_WEB ? (
        <>
          <WebNotificationBridge />
          <WebLeaveGuard />
        </>
      ) : (
        <>
          {/* Só no Electron: bandeja, overlay de jogo e atualizações. */}
          <BackgroundBridge />
          <PerfBridge />
          <OverlayBridge />
          <GameActivityBridge />
          <MusicActivityBridge />
          <UpdateBridge />
          <NoticeStack>
            <SandboxNotice />
            <AutoUpdateUnavailableNotice />
          </NoticeStack>
          <UpdateCallBridge />
        </>
      )}
      <UserProfileCard />
      <UserProfileModal />
      <ServerCardHost />
      <UserContextMenu />
      <ImageContextMenu />
      <ReactionLimitModal />
      <SuperReactionBursts />
      <FriendActionsHost />
      <CopyProfileHost />
      <NoteMusicHost />
      <SettingsScreen />
      <ThemeEditorHost />
      <ServerSettingsScreen />
      <ModerationHost />
      <StreamJoinHost />
      {/* "Editar foto" dos anexos, antes de enviar. */}
      <ImageEditorHost />
      {/* Atualização obrigatória (desktop) e novidades (desktop e web); sem nada disso, os anúncios e a votação do nome. */}
      <ReleaseGate
        idle={
          <QuietWhileAuthorizing>
            <AnnouncementGate fallback={<NameVoteGate />} />
          </QuietWhileAuthorizing>
        }
      />
      {/* O dia de Natal e a virada do ano, em tela cheia, uma vez por conta. */}
      <QuietWhileAuthorizing>
        <FestasGate />
      </QuietWhileAuthorizing>
      {/* Campanha de apoio por Pix (ícone dourado na barra lateral). */}
      <ApoioGate />
      {/* Retrospectiva do ano: pergunta se está aberta e a mostra em tela cheia. */}
      <RetrospectivaGate />
      {/* Saldo de créditos e avisos do WS; não desenha nada. */}
      <CreditosGate />
      {/* Palpites da call e avisos do WS; não desenha nada. */}
      <PalpitesGate />
      {customTitleBar ? (
        <div className="flex h-full flex-col">
          <TitleBar center={<TitleBarServerSlot />} />
          <div className="relative min-h-0 flex-1">
            <RouterProvider router={router} />
          </div>
        </div>
      ) : (
        <RouterProvider router={router} />
      )}
    </>
  )
}

export default App
