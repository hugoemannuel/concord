import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'
import { PREVIEW_BOOST_CALL_ID } from './features/levels/lib/boost'
import { useBoostStore } from './features/levels/store/boostStore'
import { useCallStore } from './features/call/store/callStore'
import { AppErrorBoundary } from './shared/ui/AppErrorScreen'
import { useLevelStore } from './features/levels/store/levelStore'
import { startThemeSync } from './features/settings/store/themeStore'
import { startWebAppIcon } from './features/appIcon/lib/webFavicon'
import { startCustomThemes } from './features/appearance/lib/customThemesStart'
import { startProfileSounds } from './features/call/lib/profileSoundStart'
import { startScreenSounds } from './features/call/lib/screenSoundsStart'
import { startAnnouncedLives } from './features/call/lib/announcedLivesStart'
import { startAppSounds } from './features/appsounds/lib/appSoundsStart'
import { startArrivalBadges } from './features/call/lib/arrivalEventsStart'
import { startGroupCalls } from './features/call/lib/groupCallsStart'
import { startCallInvites } from './features/call/lib/callInviteStart'
import { startBoasVindas } from './features/boasvindas/lib/boasVindasStart'
import { startCastigos } from './features/castigo/lib/castigoStart'
import { startSavedProfilesSync } from './features/savedProfiles/lib/savedProfilesStart'
import { startMemberProfilesSync } from './features/memberProfiles/lib/memberProfileStart'
import { startPersonalNotesSync } from './features/personalNotes/lib/personalNotesStart'
import { startSpeechReport } from './features/call/lib/speechReportStart'
import { startXpStatus } from './features/levels/lib/xpStatusStart'
import { startPushToTalk } from './features/call/lib/pushToTalkStart'
import { startPresenceActivity } from './features/activity/lib/presenceActivityStart'
import { startServerProfile } from './features/serverprofile/lib/serverProfileStart'
import { startTTS } from './features/tts/lib/ttsStart'
import { startSessionRevoked } from './features/auth/lib/sessionRevokedStart'
import { startPluginsEvents } from './features/plugins/lib/pluginsEventsStart'
import { startJoinRequestsEvents } from './features/joinrequests/lib/joinRequestsEventsStart'
import { startSalinhasEvents } from './features/salinhasEmJogo/lib/salinhasEvents'
import { startReportsEvents } from './features/reports/lib/reportsEventsStart'
import { startServerLevels } from './features/serverlevel/lib/serverLevelStart'
import { startErrorReports } from './features/errorReports/lib/errorReportStart'
import { startDeviceTelemetry } from './features/observability/lib/device/deviceTelemetryStart'
import { startRenderTelemetry } from './features/apm/lib/renderTelemetryStart'
import { startUsage } from './features/usage/lib/usageStart'
import { IS_WEB } from './shared/lib/config'
import { keepNativeFieldMenu } from './shared/lib/nativeFieldMenu'
import { ignoreAnimationLoops } from './shared/lib/quietAnimations'

// Relatório de erros (docs/adr/0068): primeiro, para pegar os erros dos outros start*.
startErrorReports()

// Tema salvo antes do primeiro render: o app já abre com as cores certas (os
// temas próprios primeiro, para o CSS deles existir quando o tema for aplicado).
startCustomThemes()
startThemeSync()

// Ícone da aba escolhido em Aparência (no desktop quem troca é o main).
if (IS_WEB) startWebAppIcon()

// Sons escolhidos em Configurações → Notificações (trocam os do playSound).
startAppSounds()

// Som de quem entra e sai da call (o som de entrada/saída da pessoa ou o padrão).
startProfileSounds()

// Sons da transmissão: live aberta, encerrada e alguém entrando nela.
startScreenSounds()

// Quem segue ao vivo enquanto troca de janela não sai da minha tela (docs/adr/0150).
startAnnouncedLives()

// Selo "Chegou" de quem entra no canal de voz.
startArrivalBadges()

// Aviso de fala para o servidor: 10 min sem falar na call para o XP e os badges.
startSpeechReport()

// Estado de ganho/pausa de XP vindo do servidor (voice:xp_status).
startXpStatus()

// Apertar para falar: a tecla que abre o microfone na call (docs/adr/0110).
startPushToTalk()

// Cartões de convite para a call na DM: viram "inválidos" quando a call acaba.
startCallInvites()

// Chamadas em andamento nos meus grupos: o aviso na conversa e o toque que já acabou.
startGroupCalls()

// Castigo nas calls: os castigos do servidor e as votações da call.
startCastigos()
startBoasVindas()

// Perfis salvos: a lista acompanha as mudanças feitas em outros aparelhos.
startSavedProfilesSync()
startMemberProfilesSync()

// Apelidos que dei a amigos e as minhas notas sobre as pessoas (personal:*).
startPersonalNotesSync()

// O jogo e a música dos outros agora (presence:activity).
startPresenceActivity()

// O perfil, a faixa e a tag dos servidores (server:profile, server:tag, user:server_tag).
startServerProfile()

// Nível do servidor: a barra anda e a subida vira um toast (server:level:*).
startServerLevels()

// Mensagens /tts lidas em voz para quem está em call.
startTTS()

// Sessão encerrada pelo servidor (WS 4001): volta ao login.
startSessionRevoked()

// Plugins instalados/ligados mudaram (plugins:changed).
startPluginsEvents()
startJoinRequestsEvents()
startSalinhasEvents()
startReportsEvents()
startDeviceTelemetry() // CPU, memória e travadas do aparelho, só com login de conta (docs/adr/0069)
startRenderTelemetry() // tempos de render React em lote para /admin/desempenho (docs/adr/0143)
startUsage() // quais funções são usadas, só a contagem (docs/adr/0137)

// Soltar um arquivo fora do chat não pode fazer o Electron abrir o arquivo no
// lugar do app (o chat trata o próprio drop).
window.addEventListener('dragover', (e) => e.preventDefault())
window.addEventListener('drop', (e) => e.preventDefault())

// Botão direito em campo de texto: menu nativo, com o corretor (issue #795).
keepNativeFieldMenu(window)

// Dev: `__salinhaLevelUp(85)` no console toca a animação de subir de nível;
// `__salinhaLevelUp('marco')` toca o pr�ximo marco depois do seu n�vel.
// `__salinhaBoost(175)` liga um buff de XP falso (125/150/175/200/250/300/400) na sua call.
if (import.meta.env.DEV) {
  const dev = window as unknown as {
    __salinhaLevelUp: (level: number | 'marco') => void
    __salinhaBoost: (percent: number) => void
  }
  dev.__salinhaLevelUp = (level) => {
    const store = useLevelStore.getState()
    if (level === 'marco') store.previewNextMilestone()
    else store.previewLevelUp(level)
  }
  dev.__salinhaBoost = (percent) =>
    useBoostStore.getState().previewBoost(useCallStore.getState().callId ?? PREVIEW_BOOST_CALL_ID, percent)
}

ignoreAnimationLoops(Element.prototype)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
)
