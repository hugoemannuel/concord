import { lazy } from 'react'
import { LazyMount } from '../shared/ui/LazyView'
import AgendaHost from '../features/agenda/components/AgendaHost'
import NotifySettingsModal from '../features/notifications/components/NotifySettingsModal'
import ServerMenuHosts from '../features/servers/components/ServerMenuHosts'
import { Outlet, useLocation } from 'react-router-dom'
import ServerRail from '../features/servers/components/ServerRail'
import FriendsSidebar from '../features/friends/components/FriendsSidebar'
import ServerSidebar from '../features/servers/components/ServerSidebar'
import IncomingCallModal from '../features/call/components/IncomingCallModal'
import CallOverlay from '../features/call/components/CallOverlay'
import BirthdayModal from '../features/profile/components/BirthdayModal'
import EmailVerifyBanner from '../features/auth/components/EmailVerifyBanner'
import XpEventBanner from '../features/xpEvents/components/XpEventBanner'
import ConnectionBanner from '../shared/ui/ConnectionBanner'
import ScreenMiniPlayer from '../features/call/components/ScreenMiniPlayer'
import YouTubeMusicHost from '../features/music/components/YouTubeMusicHost'
import ActivityPanelHost from '../features/call/components/ActivityPanelHost'
import ScreenSharePrompt from '../features/call/components/ScreenSharePrompt'
import VideoBackgroundHost from '../features/call/components/VideoBackgroundHost'
import JoinRequestsStack from '../features/call/components/JoinRequestsStack'
import CastigoHost from '../features/castigo/components/CastigoHost'
import ModerateUserHost from '../features/moderacao/components/ModerateUserHost'
import LevelUpBanner from '../features/levels/components/LevelUpBanner'
import BoostBanner from '../features/levels/components/BoostBanner'
import LevelCelebrationHost from '../features/levels/components/LevelCelebrationHost'
import InviteConfirmModal from '../features/servers/components/InviteConfirmModal'
import ServerLevelUpHost from '../features/serverlevel/components/ServerLevelUpHost'
import { useFlushPendingLevelUp } from '../features/levels/hooks/useScreenCelebration'
import BadgesHost from '../features/levels/components/BadgesHost'
import BadgeUnlockToast from '../features/levels/components/BadgeUnlockToast'
import ForwardMessageHost from '../features/chat/components/forward/ForwardMessageHost'
import BotsHost from '../features/botMessages/components/BotsHost'
import AddBotHost from '../features/bots/components/add/AddBotHost'
import NotifyUserModal from '../features/announcements/components/NotifyUserModal'
import ReportModalHost from '../features/reports/components/ReportModalHost'
import ShortcutsHost from '../features/settings/components/ShortcutsHost'
import { useGlobalShortcuts } from '../features/settings/hooks/useGlobalShortcuts'
import { useInviteLinkClicks } from '../features/servers/hooks/useInviteLinkClicks'
import { useGuestLinkClicks } from '../features/guests/hooks/useGuestLinkClicks'
import { useAppLinkClicks } from '../features/links/hooks/useAppLinkClicks'
import { useGuestVisitsSync } from '../features/guests/hooks/useGuestVisitsSync'
import GuestVisitSidebar from '../features/guests/components/GuestVisitSidebar'
import GuestVisitConfirmModal from '../features/guests/components/GuestVisitConfirmModal'
import { sectionKind } from '../features/navigation/lib/mobileNav'
import { useAuthStore } from '../features/auth/store/authStore'
import { useSessionConnection } from '../features/auth/hooks/useSessionConnection'
import { useAccountRefresh } from '../features/auth/hooks/useAccountRefresh'
import { useUIStore } from '../shared/store/uiStore'
import { useAppViewportHeight } from '../shared/hooks/useAppViewportHeight'
import { useMobileShell } from '../features/navigation/hooks/useMobileShell'
import { RenderProfiler } from '../features/apm/components/RenderProfiler'

const QuickSwitcherModal = lazy(() => import('../features/friends/components/QuickSwitcherModal'))

// A coluna ao lado do trilho: a do servidor, a da visita (link de visitante)
// ou, no resto, as DMs.
const SIDEBARS: Record<string, () => React.JSX.Element> = {
  server: ServerSidebar,
  visit: GuestVisitSidebar
}

// Celular: a barra de canais/DMs (a <aside> depois da do trilho) ocupa o resto
// da largura, sem a largura arrastável do desktop.
const NAV_FILL =
  'max-md:[&>aside~aside]:w-auto! max-md:[&>aside~aside]:min-w-0 max-md:[&>aside~aside]:flex-1'

function AppShell(): React.JSX.Element {
  useFlushPendingLevelUp()
  useGlobalShortcuts()
  useInviteLinkClicks()
  useGuestLinkClicks()
  useAppLinkClicks()
  const quickSwitcherOpen = useUIStore((s) => s.quickSwitcherOpen)
  const setQuickSwitcherOpen = useUIStore((s) => s.setQuickSwitcherOpen)
  const location = useLocation()
  const Sidebar = SIDEBARS[sectionKind(location.pathname)] ?? FriendsSidebar
  const hasToken = Boolean(useAuthStore((s) => s.accessToken))

  useSessionConnection(hasToken)
  // A conta salva no aparelho pode estar velha (ex.: e-mail confirmado no navegador).
  useAccountRefresh(hasToken)
  useGuestVisitsSync(hasToken)
  useAppViewportHeight()
  // Celular: uma coluna por vez (a lista ou o conteúdo). Desktop: as duas.
  const { columns, contentRef } = useMobileShell()

  return (
    <div className="flex h-full">
      <div className={`${columns.nav} ${NAV_FILL}`}>
        <ServerRail />
        <RenderProfiler id="ServerSidebar">
          <Sidebar />
        </RenderProfiler>
      </div>
      <div ref={contentRef} className={`flex min-w-0 flex-1 flex-col ${columns.content}`}>
        <ConnectionBanner />
        <EmailVerifyBanner />
        <XpEventBanner />
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <RenderProfiler id="AppShell">
            <Outlet />
          </RenderProfiler>
        </main>
      </div>
      <IncomingCallModal />
      <JoinRequestsStack />
      <CastigoHost />
      <ModerateUserHost />
      <RenderProfiler id="CallOverlay">
        <CallOverlay />
      </RenderProfiler>
      <BirthdayModal />
      <ScreenMiniPlayer />
      <YouTubeMusicHost />
      <ActivityPanelHost />
      <ScreenSharePrompt />
      <VideoBackgroundHost />
      <LevelCelebrationHost />
      <InviteConfirmModal />
      <ForwardMessageHost />
      <AgendaHost />
      <NotifyUserModal />
      <ReportModalHost />
      <BotsHost />
      <AddBotHost />
      <GuestVisitConfirmModal />
      <ServerLevelUpHost />

      <LevelUpBanner />
      <BoostBanner />
      <BadgeUnlockToast />
      <BadgesHost />
      <NotifySettingsModal />
      <ServerMenuHosts />
      <LazyMount when={quickSwitcherOpen}>
        <QuickSwitcherModal open onClose={() => setQuickSwitcherOpen(false)} />
      </LazyMount>
      <ShortcutsHost />
    </div>
  )
}

export default AppShell
