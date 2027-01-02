import { lazy, type ReactNode } from 'react'
import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom'
import Home from './Home'
import Friends from '../features/friends/pages/Friends'
import ServerView from '../features/servers/pages/ServerView'
import DmChat from '../features/chat/pages/DmChat'
import GroupChat from '../features/chat/pages/GroupChat'
import HubBackFrame from '../features/improvements/components/HubBackFrame'
import { adminTabPath } from '../features/admin/lib/adminRoute'
import TeamBackFrame from '../features/team/components/TeamBackFrame'
import { TEAM_REPORTS_PATH } from '../features/team/lib/teamArea'
import Login from '../features/auth/pages/Login'
import Register from '../features/auth/pages/Register'
import GuestSessionGate from '../features/guests/components/GuestSessionGate'
import GuestVisitRedirect from '../features/guests/components/GuestVisitRedirect'
import RequireAuth from '../features/auth/components/RequireAuth'
import RedirectIfAuthed from '../features/auth/components/RedirectIfAuthed'
import AppShell from './AppShell'
import MobileBackFrame from '../features/navigation/components/MobileBackFrame'
import { RouteErrorScreen } from '../shared/ui/AppErrorScreen'
import { LazyRoute } from '../shared/ui/LazyView'
import { IS_WEB } from '../shared/lib/config'

// Rotas fora do caminho crítico carregam sob demanda para enxugar o bundle inicial.
const ReminderRedirect = lazy(() => import('../features/agenda/pages/ReminderRedirect'))
const MessageFavoritesPage = lazy(
  () => import('../features/messageFavorites/pages/MessageFavoritesPage')
)
const TeamHub = lazy(() => import('../features/team/pages/TeamHub'))
const SalinhaReportsPage = lazy(() => import('../features/reports/pages/SalinhaReportsPage'))
const PluginReviewPage = lazy(() => import('../features/plugins/pages/PluginReviewPage'))
const PluginLinkPage = lazy(() => import('../features/plugins/pages/PluginLinkPage'))
const BotReviewPage = lazy(() => import('../features/bots/pages/BotReviewPage'))
const LiveObservability = lazy(() => import('../features/observability/pages/LiveObservability'))
const AdminPage = lazy(() => import('../features/admin/pages/AdminPage'))
const ImprovementsHub = lazy(() => import('../features/improvements/pages/ImprovementsHub'))
const GameServersPage = lazy(() => import('../features/gameservers/pages/GameServersPage'))
const SalinhasEmJogo = lazy(() => import('../features/salinhasEmJogo/pages/SalinhasEmJogo'))
const MatchPage = lazy(() => import('../features/salinhasEmJogo/pages/MatchPage'))
const MatchLinkRedirect = lazy(() => import('../features/salinhasEmJogo/pages/MatchLinkRedirect'))
const NoticePage = lazy(() => import('../features/moderacao/pages/NoticePage'))
const ProposalsPage = lazy(() => import('../features/proposals/pages/ProposalsPage'))
const Changelog = lazy(() => import('../features/updates/pages/Changelog'))
const Ranking = lazy(() => import('../features/ranking/pages/Ranking'))
const GuestVisitPage = lazy(() => import('../features/guests/pages/GuestVisitPage'))
const ForgotPassword = lazy(() => import('../features/auth/pages/ForgotPassword'))
const ResetPassword = lazy(() => import('../features/auth/pages/ResetPassword'))
const VerifyEmail = lazy(() => import('../features/auth/pages/VerifyEmail'))
const CreditosRetorno = lazy(() => import('../features/creditos/pages/CreditosRetorno'))
const InviteLanding = lazy(() => import('../features/servers/pages/InviteLanding'))
const AddBotLanding = lazy(() => import('../features/bots/pages/AddBotLanding'))
const GuestLanding = lazy(() => import('../features/guests/pages/GuestLanding'))
const AuthorizePage = lazy(() => import('../features/oauth/pages/AuthorizePage'))

const lazyPage = (el: ReactNode): React.JSX.Element => <LazyRoute>{el}</LazyRoute>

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
      { path: 'lembrete/:id', element: lazyPage(<ReminderRedirect />) },
      // Favoritas, lembretes e mensagens agendadas (link na barra do Início).
      {
        path: 'favoritas/:aba?',
        element: <MobileBackFrame>{lazyPage(<MessageFavoritesPage />)}</MobileBackFrame>
      },
      // Área do time (só o time tech): a tela de cards e as telas que ela abre,
      // com o "voltar" para ela (TeamBackFrame). Cada tela confere o acesso.
      {
        path: 'time',
        element: <MobileBackFrame>{lazyPage(<TeamHub />)}</MobileBackFrame>
      },
      // Denúncias enviadas diretamente para a equipe da Salinha.
      {
        path: 'time/denuncias',
        element: <TeamBackFrame>{lazyPage(<SalinhaReportsPage />)}</TeamBackFrame>
      },
      // Revisão dos plugins: a fila da vitrine, as denúncias e a busca (docs/adr/0128).
      {
        path: 'time/plugins',
        element: <TeamBackFrame>{lazyPage(<PluginReviewPage />)}</TeamBackFrame>
      },
      // Link de um plugin: o que ele é e onde instalar.
      {
        path: 'plugins/:pluginId',
        element: <MobileBackFrame>{lazyPage(<PluginLinkPage />)}</MobileBackFrame>
      },
      // Bots que pediram para entrar na vitrine.
      {
        path: 'time/bots',
        element: <TeamBackFrame>{lazyPage(<BotReviewPage />)}</TeamBackFrame>
      },
      // Painel de observabilidade em abas (/observabilidade/<aba>), só devs
      // (docs/OBSERVABILIDADE.md).
      {
        path: 'observabilidade/:aba?',
        element: <TeamBackFrame>{lazyPage(<LiveObservability />)}</TeamBackFrame>
      },
      // Painel do time (/admin/<aba>): só o time tech; a página pergunta ao
      // servidor antes de mostrar (ADR 0097).
      {
        path: 'admin/:aba?',
        element: <TeamBackFrame>{lazyPage(<AdminPage />)}</TeamBackFrame>
      },
      // Antiga página de convites: agora é a aba "Convites" do Início.
      { path: 'invites', element: <Navigate to="/friends" replace /> },
      // Aba do diamante: o hub com 3 cards e as telas que ele abre. As telas
      // ganham o "voltar" para o hub (HubBackFrame); só o hub leva à lista no celular.
      {
        path: 'melhorias',
        element: <MobileBackFrame>{lazyPage(<ImprovementsHub />)}</MobileBackFrame>
      },
      // Avisos virou aba do painel do time (ADR 0098); o endereço antigo leva para lá.
      { path: 'melhorias/avisos', element: <Navigate to={adminTabPath('avisos')} replace /> },
      // Servidores de jogos da Salinha (Minecraft, Terraria...).
      {
        path: 'melhorias/servidores-de-jogos',
        element: <HubBackFrame>{lazyPage(<GameServersPage />)}</HubBackFrame>
      },
      // Salinhas em Jogo: vagas e duelos entre servidores (#829).
      {
        path: 'melhorias/salinhas-em-jogo',
        element: <HubBackFrame>{lazyPage(<SalinhasEmJogo />)}</HubBackFrame>
      },
      {
        path: 'melhorias/salinhas-em-jogo/:id',
        element: <HubBackFrame>{lazyPage(<MatchPage />)}</HubBackFrame>
      },
      // O link da partida na DM do Salinha Bot.
      { path: 'salinhas/:id', element: lazyPage(<MatchLinkRedirect />) },
      // O link do aviso do time na DM do Salinha Bot (docs/adr/0132).
      {
        path: 'aviso/:id',
        element: <MobileBackFrame>{lazyPage(<NoticePage />)}</MobileBackFrame>
      },
      // As denúncias foram para a área do time; o endereço antigo leva para lá.
      { path: 'melhorias/denuncias', element: <Navigate to={TEAM_REPORTS_PATH} replace /> },
      {
        path: 'proposals',
        element: <HubBackFrame>{lazyPage(<ProposalsPage />)}</HubBackFrame>
      },
      {
        path: 'changelog',
        element: <HubBackFrame>{lazyPage(<Changelog />)}</HubBackFrame>
      },
      {
        path: 'ranking',
        element: <HubBackFrame>{lazyPage(<Ranking />)}</HubBackFrame>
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
      { path: 'visitas/:serverId', element: lazyPage(<GuestVisitPage />) }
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
    element: <RedirectIfAuthed>{lazyPage(<ForgotPassword />)}</RedirectIfAuthed>
  },
  // Links dos e-mails: valem com ou sem sessão neste navegador.
  { path: '/reset-password', element: lazyPage(<ResetPassword />) },
  { path: '/verify-email', element: lazyPage(<VerifyEmail />) },
  // Volta da página de pagamento dos créditos: vale com ou sem sessão.
  { path: '/creditos/retorno', element: lazyPage(<CreditosRetorno />) },
  {
    // Link de convite: abre sem login (o cartão mostra o servidor antes).
    path: '/convite/:code',
    element: lazyPage(<InviteLanding />),
    errorElement: <RouteErrorScreen />
  },
  {
    // Link para pôr um bot num servidor: sem conta, pede para entrar; com conta,
    // a confirmação abre dentro do app.
    path: '/bots/:id/adicionar',
    element: lazyPage(<AddBotLanding />),
    errorElement: <RouteErrorScreen />
  },
  {
    // Link de visitante para uma call: sem conta, só a call; com conta, a
    // confirmação dentro do app.
    path: '/visitante/:token',
    element: lazyPage(<GuestLanding />),
    errorElement: <RouteErrorScreen />
  },
  // Um programa (Claude, Cursor...) pede para usar a conta: a página cuida do login.
  {
    path: '/autorizar',
    element: <GuestSessionGate>{lazyPage(<AuthorizePage />)}</GuestSessionGate>,
    errorElement: <RouteErrorScreen />
  },
  {
    path: '*',
    element: <Navigate to="/" replace />
  }
])

export default router
