import { registerGlobals } from '@livekit/react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useSoundboardEvents } from '../src/features/soundboard/hooks/useSoundboardEvents'
import { AppUpdateHost } from '../src/features/appUpdate/components/AppUpdateHost'
import { useAppUpdate } from '../src/features/appUpdate/hooks/useAppUpdate'
import { useGroupDmLive } from '../src/features/groupDm/hooks/useGroupDmLive'
import { useGroupCallsLive } from '../src/features/call/hooks/useGroupCalls'
import { useCallEvents } from '../src/features/call/hooks/useCallEvents'
import { useLevelEvents } from '../src/features/levels/hooks/useLevelEvents'
import { useStartupPermissions } from '../src/features/permissions/hooks/useStartupPermissions'
import { useMusicEvents } from '../src/features/music/hooks/useMusicEvents'
import { YouTubeMusicDock } from '../src/features/music/components/YouTubeMusicDock'
import { useCallLifecycle } from '../src/features/call/hooks/useCallLifecycle'
import { useCallPresence } from '../src/features/call/hooks/useCallPresence'
import { useIncomingCallRoute } from '../src/features/call/hooks/useIncomingCallRoute'
import { useCurrentUser } from '../src/features/auth/hooks/useCurrentUser'
import { useUnreadLive } from '../src/features/chat/hooks/useUnreadLive'
import { useChannelsLive } from '../src/features/servers/hooks/useChannelsLive'
import { useInAppNotifications } from '../src/features/notifications/hooks/useInAppNotifications'
import { useNotifySettingsLive } from '../src/features/notifications/hooks/useNotifySettingsLive'
import { NotifySettingsSheet } from '../src/features/notifications/components/NotifySettingsSheet'
import { useCallForeground } from '../src/features/call/hooks/useCallForeground'
import { ErrorReportBridge } from '../src/features/errorReports/components/ErrorReportBridge'
import { startErrorReports } from '../src/features/errorReports/lib/errorReportStart'
import { useCallTelemetry } from '../src/features/observability/hooks/useCallTelemetry'
import { registerCallService } from '../src/features/call/lib/notifeeForeground'
import { useNotificationTap } from '../src/features/notifications/hooks/useNotificationTap'
import { useTrayCleanup } from '../src/features/notifications/hooks/useTrayCleanup'
import { usePersonalNotesLive } from '../src/features/personalNotes/hooks/usePersonalNotesLive'
import { usePushRegistration } from '../src/features/notifications/hooks/usePushRegistration'
import { useThemeSync } from '../src/features/appearance/hooks/useThemeSync'
import { usePendingLink } from '../src/features/links/hooks/usePendingLink'
import { useGuestsLive } from '../src/features/guests/hooks/useGuestsLive'
import { usePhoneActivity } from '../src/features/activity/hooks/usePhoneActivity'
import { useUsage } from '../src/features/usage/hooks/useUsage'
import { touchedApp } from '../src/features/usage/lib/usageStart'
import { useAppSounds } from '../src/features/appsounds/hooks/useAppSounds'
import { useTopicsLive } from '../src/features/topics/hooks/useTopicsLive'
import { useFriendsLive } from '../src/features/friends/hooks/useFriendsLive'
import { useUserUpdates } from '../src/features/profile/hooks/useUserUpdates'
import { useServersLive } from '../src/features/servers/hooks/useServersLive'
import { usePluginsEvents } from '../src/features/plugins/hooks/usePluginsEvents'
import { useSalinhasEvents } from '../src/features/salinhasEmJogo/hooks/useSalinhasEvents'
import { useProposalsLive } from '../src/features/proposals/hooks/useProposalsLive'
import { useResetOnSignOut } from '../src/features/servers/hooks/useResetOnSignOut'
import { useNetworkWatcher, useRealtimeSession } from '../src/features/auth/hooks/useRealtimeSession'
import { useInterfaceFont } from '../src/features/appearance/hooks/useInterfaceFont'
import { bindAuthSession } from '../src/features/auth/lib/bindAuthSession'
import { useAuthStore } from '../src/features/auth/store/authStore'
import { colors, isLightTheme } from '../src/shared/theme/tokens'
import { ErrorBoundary } from '../src/shared/ui/ErrorBoundary'
import { SheetProvider } from '../src/shared/ui/sheet/sheetHost'
import { ToastHost } from '../src/shared/ui/ToastHost'

// A tarefa do serviço em primeiro plano da chamada precisa estar registrada antes de ele ser ligado (ADR 0028).
registerCallService()

void SplashScreen.preventAutoHideAsync()
// WebRTC do LiveKit: precisa rodar uma vez, antes de qualquer chamada (ADR 0023).
registerGlobals()
bindAuthSession()
// Antes da primeira renderização: o erro que quebra a primeira tela já chega ao relatório (ADR 0068).
startErrorReports()

function Gate() {
  const session = useAuthStore((s) => s.status)
  // A fonte do tema entra antes da primeira tela: até lá, a de abertura continua.
  const status = useInterfaceFont() ? session : 'loading'
  useRealtimeSession()
  useNetworkWatcher()
  useCurrentUser()
  useResetOnSignOut()
  // Antes das não lidas e dos avisos: eles perguntam de que canal o tópico é filho.
  useTopicsLive()
  useUnreadLive()
  useChannelsLive()
  useInAppNotifications()
  useNotifySettingsLive()
  useCallForeground()
  usePushRegistration()
  useStartupPermissions()
  useNotificationTap()
  useTrayCleanup()
  useCallEvents()
  useGroupCallsLive()
  useMusicEvents()
  useLevelEvents()
  useCallPresence()
  useCallLifecycle()
  useIncomingCallRoute()
  useCallTelemetry()
  useAppUpdate()
  useSoundboardEvents()
  useGroupDmLive()
  useServersLive()
  useSalinhasEvents()
  useProposalsLive()
  usePluginsEvents()
  useFriendsLive()
  useUserUpdates()
  usePersonalNotesLive()
  useThemeSync()
  useAppSounds()
  useUsage()
  usePhoneActivity()
  usePendingLink()
  useGuestsLive()

  useEffect(() => {
    void useAuthStore.getState().restore()
  }, [])

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync()
  }, [status])

  // Splash visível até a sessão ser restaurada: nenhuma tela decide sozinha se há login.
  if (status === 'loading') return null

  return (
    <>
      {/* O vídeo da música do YouTube fica no topo e as telas ocupam o resto. O provider de dentro
          mede a área que sobra: sem ele, as telas reservariam a barra de status duas vezes. */}
      <YouTubeMusicDock />
      <SafeAreaProvider style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, orientation: 'portrait', contentStyle: { backgroundColor: colors.bgApp } }}>
          <Stack.Protected guard={status === 'signedIn'}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
      {/* Silenciar e nível de aviso: abre do canal, do servidor ou das Configurações. */}
      {status === 'signedIn' ? <NotifySettingsSheet /> : null}
      <AppUpdateHost />
    </>
  )
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bgApp }} onTouchStart={touchedApp}>
      <SafeAreaProvider>
        <StatusBar style={isLightTheme ? 'dark' : 'light'} />
        <ErrorReportBridge />
        <ErrorBoundary>
          <SheetProvider>
            <Gate />
          </SheetProvider>
        </ErrorBoundary>
        {/* Por último: o aviso aparece por cima das telas e das folhas. */}
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
