import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom'
import Home from './Home'
import Friends from '../features/friends/pages/Friends'
import ServerView from '../features/servers/pages/ServerView'
import DmChat from '../features/chat/pages/DmChat'
import GroupChat from '../features/chat/pages/GroupChat'
import ReminderRedirect from '../features/agenda/pages/ReminderRedirect'
import MessageFavoritesPage from '../features/messageFavorites/pages/MessageFavoritesPage'
import ProposalsPage from '../features/proposals/pages/ProposalsPage'
import Changelog from '../features/updates/pages/Changelog'
import HubBackFrame from '../features/improvements/components/HubBackFrame'
import ImprovementsHub from '../features/improvements/pages/ImprovementsHub'
import GameServersPage from '../features/gameservers/pages/GameServersPage'
import SalinhaReportsPage from '../features/reports/pages/SalinhaReportsPage'
import PluginLinkPage from '../features/plugins/pages/PluginLinkPage'
import PluginReviewPage from '../features/plugins/pages/PluginReviewPage'
import AddBotLanding from '../features/bots/pages/AddBotLanding'
import BotReviewPage from '../features/bots/pages/BotReviewPage'
import Ranking from '../features/ranking/pages/Ranking'
import MatchLinkRedirect from '../features/salinhasEmJogo/pages/MatchLinkRedirect'
import MatchPage from '../features/salinhasEmJogo/pages/MatchPage'
import SalinhasEmJogo from '../features/salinhasEmJogo/pages/SalinhasEmJogo'
import LiveObservability from '../features/observability/pages/LiveObservability'
import AdminPage from '../features/admin/pages/AdminPage'
import { adminTabPath } from '../features/admin/lib/adminRoute'
import TeamBackFrame from '../features/team/components/TeamBackFrame'
import NoticePage from '../features/moderacao/pages/NoticePage'
import { TEAM_REPORTS_PATH } from '../features/team/lib/teamArea'
import TeamHub from '../features/team/pages/TeamHub'
import Login from '../features/auth/pages/Login'
import Register from '../features/auth/pages/Register'
import ForgotPassword from '../features/auth/pages/ForgotPassword'
import ResetPassword from '../features/auth/pages/ResetPassword'
import VerifyEmail from '../features/auth/pages/VerifyEmail'
import CreditosRetorno from '../features/creditos/pages/CreditosRetorno'
import InviteLanding from '../features/servers/pages/InviteLanding'
import GuestLanding from '../features/guests/pages/GuestLanding'
import GuestSessionGate from '../features/guests/components/GuestSessionGate'
import GuestVisitPage from '../features/guests/pages/GuestVisitPage'
import GuestVisitRedirect from '../features/guests/components/GuestVisitRedirect'
import AuthorizePage from '../features/oauth/pages/AuthorizePage'
import RequireAuth from '../features/auth/components/RequireAuth'
import RedirectIfAuthed from '../features/auth/components/RedirectIfAuthed'
import AppShell from './AppShell'
import MobileBackFrame from '../features/navigation/components/MobileBackFrame'
import { RouteErrorScreen } from '../shared/ui/AppErrorScreen'
import { IS_WEB } from '../shared/lib/config'

// Desktop carrega de file:// e precisa do hash (#/rota). No navegador as rotas
// são caminhos de verdade: o Caddy devolve o index.html para qualquer rota
// (try_files), então recarregar em /servers/… continua no mesmo lugar.
const createRouter = IS_WEB ? createBrowserRouter : createHashRouter

// errorElement: tela "Algo deu errado" em vez do erro cru do react-router.
export const router = createRouter([
  {
    path: '/',
    element: (
      <GuestSessionGate>
        <RequireAuth>
          <AppShell />
        </RequireAuth>
      </GuestSessionGate>
    ),
    errorElement: <RouteErrorScreen />,
    children: [
      { index: true, element: <Home /> },
      { path: 'friends', element: <Friends /> },
      // Aviso de um lembrete: abre a mensagem dele.
      { path: 'lembrete/:id', element: <ReminderRedirect /> },
      // Favoritas, lembretes e mensagens agendadas (link na barra do Início).
      {
        path: 'favoritas/:aba?',
        element: (
          <MobileBackFrame>
            <MessageFavoritesPage />
          </MobileBackFrame>
        )
      },
      // Área do time (só o time tech): a tela de cards e as telas que ela abre,
      // com o "voltar" para ela (TeamBackFrame). Cada tela confere o acesso.
      {
        path: 'time',
        element: (
          <MobileBackFrame>
            <TeamHub />
          </MobileBackFrame>
        )
      },
      // Denúncias enviadas diretamente para a equipe da Salinha.
      {
        path: 'time/denuncias',
        element: (
          <TeamBackFrame>
            <SalinhaReportsPage />
          </TeamBackFrame>
        )
      },
      // Revisão dos plugins: a fila da vitrine, as denúncias e a busca (docs/adr/0128).
      {
        path: 'time/plugins',
        element: (
          <TeamBackFrame>
            <PluginReviewPage />
          </TeamBackFrame>
        )
      },
      // Link de um plugin: o que ele é e onde instalar.
      {
        path: 'plugins/:pluginId',
        element: (
          <MobileBackFrame>
            <PluginLinkPage />
          </MobileBackFrame>
        )
      },
      // Bots que pediram para entrar na vitrine.
      {
        path: 'time/bots',
        element: (
          <TeamBackFrame>
            <BotReviewPage />
          </TeamBackFrame>
        )
      },
      // Painel de observabilidade em abas (/observabilidade/<aba>), só devs
      // (docs/OBSERVABILIDADE.md).
      {
        path: 'observabilidade/:aba?',
        element: (
          <TeamBackFrame>
            <LiveObservability />
          </TeamBackFrame>
        )
      },
      // Painel do time (/admin/<aba>): só o time tech; a página pergunta ao
      // servidor antes de mostrar (ADR 0097).
      {
        path: 'admin/:aba?',
        element: (
          <TeamBackFrame>
            <AdminPage />
          </TeamBackFrame>
        )
      },
      // Antiga página de convites: agora é a aba "Convites" do Início.
      { path: 'invites', element: <Navigate to="/friends" replace /> },
      // Aba do diamante: o hub com 3 cards e as telas que ele abre. As telas
      // ganham o "voltar" para o hub (HubBackFrame); só o hub leva à lista no celular.
      {
        path: 'melhorias',
        element: (
          <MobileBackFrame>
            <ImprovementsHub />
          </MobileBackFrame>
        )
      },
      // Avisos virou aba do painel do time (ADR 0098); o endereço antigo leva para lá.
      { path: 'melhorias/avisos', element: <Navigate to={adminTabPath('avisos')} replace /> },
      // Servidores de jogos da Salinha (Minecraft, Terraria...).
      {
        path: 'melhorias/servidores-de-jogos',
        element: (
          <HubBackFrame>
            <GameServersPage />
          </HubBackFrame>
        )
      },
      // Salinhas em Jogo: vagas e duelos entre servidores (#829).
      {
        path: 'melhorias/salinhas-em-jogo',
        element: (
          <HubBackFrame>
            <SalinhasEmJogo />
          </HubBackFrame>
        )
      },
      {
        path: 'melhorias/salinhas-em-jogo/:id',
        element: (
          <HubBackFrame>
            <MatchPage />
          </HubBackFrame>
        )
      },
      // O link da partida na DM do Salinha Bot.
      { path: 'salinhas/:id', element: <MatchLinkRedirect /> },
      // O link do aviso do time na DM do Salinha Bot (docs/adr/0132).
      {
        path: 'aviso/:id',
        element: (
          <MobileBackFrame>
            <NoticePage />
          </MobileBackFrame>
        )
      },
      // As denúncias foram para a área do time; o endereço antigo leva para lá.
      { path: 'melhorias/denuncias', element: <Navigate to={TEAM_REPORTS_PATH} replace /> },
      {
        path: 'proposals',
        element: (
          <HubBackFrame>
            <ProposalsPage />
          </HubBackFrame>
        )
      },
      {
        path: 'changelog',
        element: (
          <HubBackFrame>
            <Changelog />
          </HubBackFrame>
        )
      },
      {
        path: 'ranking',
        element: (
          <HubBackFrame>
            <Ranking />
          </HubBackFrame>
        )
      },
      { path: 'dm/:userId', element: <DmChat /> },
      { path: 'dm/c/:conversationId', element: <GroupChat /> },
      // Servidor em que a conta é só visitante abre a visita (/visitas/…).
      {
        path: 'servers/:id',
        element: (
          <GuestVisitRedirect>
            <ServerView />
          </GuestVisitRedirect>
        )
      },
      {
        path: 'servers/:id/channels/:channelId',
        element: (
          <GuestVisitRedirect>
            <ServerView />
          </GuestVisitRedirect>
        )
      },
      // Tópico (ou post de fórum) aberto ao lado do canal ou, com ?tela=cheia, no lugar dele.
      {
        path: 'servers/:id/channels/:channelId/topicos/:topicId',
        element: (
          <GuestVisitRedirect>
            <ServerView />
          </GuestVisitRedirect>
        )
      },
      // Link de visitante de quem tem conta: só a call do convite, dentro do app.
      { path: 'visitas/:serverId', element: <GuestVisitPage /> }
    ]
  },
  {
    path: '/login',
    element: (
      <RedirectIfAuthed>
        <Login />
      </RedirectIfAuthed>
    ),
    errorElement: <RouteErrorScreen />
  },
  {
    path: '/register',
    element: (
      <RedirectIfAuthed>
        <Register />
      </RedirectIfAuthed>
    ),
    errorElement: <RouteErrorScreen />
  },
  {
    path: '/forgot-password',
    element: (
      <RedirectIfAuthed>
        <ForgotPassword />
      </RedirectIfAuthed>
    )
  },
  // Links dos e-mails: valem com ou sem sessão neste navegador.
  { path: '/reset-password', element: <ResetPassword /> },
  { path: '/verify-email', element: <VerifyEmail /> },
  // Volta da página de pagamento dos créditos: vale com ou sem sessão.
  { path: '/creditos/retorno', element: <CreditosRetorno /> },
  {
    // Link de convite: abre sem login (o cartão mostra o servidor antes).
    path: '/convite/:code',
    element: <InviteLanding />,
    errorElement: <RouteErrorScreen />
  },
  {
    // Link para pôr um bot num servidor: sem conta, pede para entrar; com conta,
    // a confirmação abre dentro do app.
    path: '/bots/:id/adicionar',
    element: <AddBotLanding />,
    errorElement: <RouteErrorScreen />
  },
  {
    // Link de visitante para uma call: sem conta, só a call; com conta, a
    // confirmação dentro do app.
    path: '/visitante/:token',
    element: <GuestLanding />,
    errorElement: <RouteErrorScreen />
  },
  // Um programa (Claude, Cursor...) pede para usar a conta: a página cuida do login.
  {
    path: '/autorizar',
    element: (
      <GuestSessionGate>
        <AuthorizePage />
      </GuestSessionGate>
    ),
    errorElement: <RouteErrorScreen />
  },
  {
    path: '*',
    element: <Navigate to="/" replace />
  }
])

export default router
