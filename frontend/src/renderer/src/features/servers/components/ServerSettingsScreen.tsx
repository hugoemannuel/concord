import { useEffect, useState } from 'react'
import ProfileScope from '../../memberProfiles/components/ProfileScope'
import { useServerSettingsStore } from '../store/serverSettingsStore'
import { useServerStore } from '../store/serverStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useServerAccess } from '../hooks/useServerAccess'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { escClosesSettings } from '../../settings/lib/settingsNav'
import { modalStack } from '../../../shared/lib/modalStack'
import { showToast } from '../../../shared/store/toastStore'
import { router } from '../../../app/router'
import { actionErrorMessage } from '../lib/permissionErrors'
import {
  resolveServerSection,
  serverSectionLabel,
  visibleServerSections
} from '../lib/serverSettingsNav'
import SettingsShell from '../../../shared/ui/SettingsShell'
import ConfirmModal from '../../friends/components/ConfirmModal'
import ProfileSection from '../../serverprofile/components/ProfileSection'
import TagSection from '../../serverprofile/components/TagSection'
import LookSection from '../../serverprofile/components/LookSection'
import RolesSection from './RolesSection'
import ServerSettingsNav from './ServerSettingsNav'
import MembersSection from './MembersSection'
import BansSection from './BansSection'
import ServerLevelSection from '../../serverlevel/components/ServerLevelSection'
import EventsSettingsSection from '../../events/components/EventsSettingsSection'
import AuditLogSection from '../../auditlog/components/AuditLogSection'
import ServerStatsSection from '../../serverstats/components/ServerStatsSection'
import PluginsSettingsSection from '../../plugins/components/PluginsSettingsSection'
import RankingVisibilitySection from '../../serverranking/components/RankingVisibilitySection'
import SalinhasEmJogoSection from '../../salinhasEmJogo/components/SalinhasEmJogoSection'
import BoasVindasSection from '../../boasvindas/components/BoasVindasSection'
import InvitesSection from '../../invitelinks/components/InvitesSection'
import JoinRequestsSection from '../../joinrequests/components/JoinRequestsSection'
import { usePendingCount } from '../../joinrequests/hooks/usePendingCount'
import ServerReportsSection from '../../reports/components/ServerReportsSection'
import { useServerReportsCount } from '../../reports/hooks/useServerReportsCount'
import { Perm } from '../lib/permissions'
import { useEventAccess } from '../../events/hooks/useEventAccess'
import EmojisSection from '../../expressions/components/EmojisSection'
import StickersSection from '../../expressions/components/StickersSection'
import SoundsSection from '../../expressions/components/SoundsSection'
import ServerBotsSection from '../../bots/components/server/ServerBotsSection'
import ServerWebhooksSection from '../../webhooks/components/ServerWebhooksSection'

const SECTION_VIEW = {
  overview: ProfileSection,
  tag: TagSection,
  look: LookSection,
  emojis: EmojisSection,
  stickers: StickersSection,
  sounds: SoundsSection,
  level: ServerLevelSection,
  roles: RolesSection,
  members: MembersSection,
  bans: BansSection,
  invites: InvitesSection,
  welcome: BoasVindasSection,
  'join-requests': JoinRequestsSection,
  reports: ServerReportsSection,
  audit: AuditLogSection,
  stats: ServerStatsSection,
  events: EventsSettingsSection,
  bots: ServerBotsSection,
  webhooks: ServerWebhooksSection,
  plugins: PluginsSettingsSection,
  ranking: RankingVisibilitySection,
  'salinhas-em-jogo': SalinhasEmJogoSection
} as const

/**
 * Configurações do servidor em tela cheia, como as de usuário: perfil, tag,
 * fundo, emojis, figurinhas e sons, nível, cargos, membros, banimentos e registro de auditoria. Cada seção só aparece para quem tem a
 * permissão (o servidor confere de novo a cada ação).
 */
function ServerSettingsScreen(): React.JSX.Element | null {
  const open = useServerSettingsStore((s) => s.open)
  // Fica fora do ServerView: os membros aparecem com o perfil deste servidor aqui também.
  const serverId = useServerStore((s) => s.currentServer?.id)
  return open ? (
    <ProfileScope serverId={serverId}>
      <ServerSettingsContent />
    </ProfileScope>
  ) : null
}

function ServerSettingsContent(): React.JSX.Element | null {
  const wanted = useServerSettingsStore((s) => s.section)
  const direct = useServerSettingsStore((s) => s.direct)
  const goTo = useServerSettingsStore((s) => s.goTo)
  const close = useServerSettingsStore((s) => s.close)
  const server = useServerStore((s) => s.currentServer)
  const access = useServerAccess()
  const [leaving, setLeaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Quem recebeu "Configurar eventos" abre a seção Eventos mesmo sem nenhuma permissão de servidor.
  const canConfigureEvents = Boolean(useEventAccess(server?.id)?.configure)
  const sections = visibleServerSections(access.perms, access.isOwner, canConfigureEvents)
  const current = resolveServerSection(access.perms, wanted, access.isOwner, canConfigureEvents)
  const pendingRequests = usePendingCount(server?.id, (access.perms & Perm.MANAGE_SERVER) !== 0)
  const openReports = useServerReportsCount(server?.id, (access.perms & Perm.ADMINISTRATOR) !== 0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // Esc num modal ou num cartão de perfil por cima fecha só ele.
      const cardOpen = useProfileCardStore.getState().target !== null
      if (escClosesSettings(e, modalStack.hasOpen() || cardOpen)) close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  // Perdeu o acesso (cargo tirado, saiu do servidor): fecha sozinha.
  useEffect(() => {
    if (!server || current === null) close()
  }, [server, current, close])

  if (!server || current === null) return null

  const View = SECTION_VIEW[current]
  const label = serverSectionLabel(sections, current)

  const leaveAndGo = (): void => {
    useChatStore.getState().handleServerDeleted(server.id)
    close()
    void router.navigate('/friends')
  }

  return (
    <SettingsShell
      ariaLabel="Configurações do servidor"
      sectionKey={current}
      startInSection={direct}
      title={label}
      titleClassName="text-ds-lg font-bold text-strong"
      contentClassName="max-w-[960px]"
      closeLabel="Fechar configurações do servidor"
      onClose={close}
      nav={
        <ServerSettingsNav
          serverName={server.name}
          sections={sections}
          currentId={current}
          onGo={goTo}
          isOwner={access.isOwner}
          onDelete={() => setDeleting(true)}
          onLeave={() => setLeaving(true)}
          badges={{ 'join-requests': pendingRequests, reports: openReports }}
        />
      }
      overlay={
        <>
          <ConfirmModal
            open={leaving}
            title={`Sair de ${server.name}`}
            confirmLabel="Sair do servidor"
            onClose={() => setLeaving(false)}
            onConfirm={async () => {
              try {
                await useServerStore.getState().leaveServer(server.id)
                leaveAndGo()
              } catch (err) {
                showToast.error(actionErrorMessage(err, 'Não foi possível sair do servidor.'))
              }
            }}
          >
            <p>
              Você sai de <b className="text-strong">{server.name}</b> e só volta com um novo convite.
            </p>
          </ConfirmModal>

          <ConfirmModal
            open={deleting}
            title={`Deletar ${server.name}`}
            confirmLabel="Deletar servidor"
            onClose={() => setDeleting(false)}
            onConfirm={async () => {
              try {
                await useServerStore.getState().deleteServer(server.id)
                leaveAndGo()
                showToast.success('Servidor deletado!')
              } catch (err) {
                showToast.error(actionErrorMessage(err, 'Falha ao deletar servidor.'))
              }
            }}
          >
            <p>
              Todos os canais e mensagens de <b className="text-strong">{server.name}</b> serão apagados
              e todos os membros serão removidos. Esta ação não pode ser desfeita.
            </p>
          </ConfirmModal>
        </>
      }
    >
      <View />
    </SettingsShell>
  )
}

export default ServerSettingsScreen
