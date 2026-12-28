import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../../shared/ui/KeyboardScreen'
import { UnsavedGuard } from '../../../../shared/ui/UnsavedGuard'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { findAppServerSection } from '../../lib/appServerSettings'
import type { ServerAccess } from '../../lib/serverAccess'
import type { ServerSettingsSectionId } from '../../lib/serverSettingsNav'
import { BansSection } from './BansSection'
import { MembersSection } from './MembersSection'
import { OverviewSection } from './OverviewSection'
import { SettingsBody } from './SettingsBody'
import { RolesSection } from '../roles/RolesSection'
import { JoinRequestsSection } from '../../../joinrequests/components/JoinRequestsSection'
import { ServerReportsSection } from '../../../reports/components/ServerReportsSection'
import { AuditLogSection } from '../../../auditlog/components/AuditLogSection'
import { ServerBotsSection } from '../../../bots/components/server/ServerBotsSection'
import { ServerPluginsSection } from '../../../plugins/components/settings/ServerPluginsSection'
import { ServerWebhooksSection } from '../../../webhooks/components/ServerWebhooksSection'
import { ExpressionManager } from '../../../expressions/components/ExpressionManager'
import { RankingVisibilitySection } from '../../../serverranking/components/RankingVisibilitySection'
import { SalinhasEmJogoSection } from '../../../salinhasEmJogo/components/SalinhasEmJogoSection'
import { WelcomeSection } from '../../../boasvindas/components/config/WelcomeSection'
import { EventsSettingsSection } from '../../../events/components/EventsSettingsSection'
import { useEventAccess } from '../../../events/hooks/useEventAccess'
import { InvitesSection } from '../../../invitelinks/components/InvitesSection'
import { ServerLevelDetails } from '../../../serverlevel/components/ServerLevelDetails'
import { LookSection } from '../../../serverprofile/components/LookSection'
import { TagSection } from '../../../serverprofile/components/TagSection'
import { ServerStatsSection } from '../../../serverstats/components/ServerStatsSection'
import { useServersStore } from '../../store/serversStore'

function RankingSection({ serverId }: { serverId: string }) {
  const server = useServersStore((s) => s.servers.find((sv) => sv.id === serverId))
  return server ? <RankingVisibilitySection server={server} /> : null
}

interface SectionProps {
  serverId: string
  access: ServerAccess
}

/** O que cada seção mostra (seção nova = uma linha aqui e no appServerSettings). */
const CONTENT: Partial<Record<ServerSettingsSectionId, (props: SectionProps) => ReactNode>> = {
  overview: ({ serverId }) => <OverviewSection serverId={serverId} />,
  tag: ({ serverId }) => <TagSection serverId={serverId} />,
  look: ({ serverId }) => <LookSection serverId={serverId} />,
  level: ({ serverId }) => <ServerLevelDetails serverId={serverId} />,
  invites: ({ serverId }) => <InvitesSection serverId={serverId} />,
  welcome: ({ serverId, access }) => <WelcomeSection serverId={serverId} access={access} />,
  events: ({ serverId }) => <EventsSettingsSection serverId={serverId} />,
  sounds: ({ serverId, access }) => <ExpressionManager kind="sound" serverId={serverId} perms={access.perms} />,
  stats: ({ serverId }) => <ServerStatsSection serverId={serverId} />,
  emojis: ({ serverId, access }) => <ExpressionManager kind="emoji" serverId={serverId} perms={access.perms} />,
  stickers: ({ serverId, access }) => <ExpressionManager kind="sticker" serverId={serverId} perms={access.perms} />,
  roles: ({ serverId, access }) => <RolesSection serverId={serverId} access={access} />,
  members: ({ serverId, access }) => <MembersSection serverId={serverId} access={access} />,
  bans: ({ serverId }) => <BansSection serverId={serverId} />,
  'join-requests': ({ serverId }) => <JoinRequestsSection serverId={serverId} />,
  reports: ({ serverId }) => <ServerReportsSection serverId={serverId} />,
  audit: ({ serverId }) => <AuditLogSection serverId={serverId} />,
  bots: ({ serverId, access }) => <ServerBotsSection serverId={serverId} perms={access.perms} />,
  webhooks: ({ serverId }) => <ServerWebhooksSection serverId={serverId} />,
  plugins: ({ serverId }) => <ServerPluginsSection serverId={serverId} />,
  ranking: ({ serverId }) => <RankingSection serverId={serverId} />,
  'salinhas-em-jogo': ({ serverId }) => <SalinhasEmJogoSection serverId={serverId} />
}

/** Uma seção das configurações do servidor em tela cheia. Sem permissão (ou perdeu), avisa em vez de abrir. */
export function ServerSettingsSectionScreen({ serverId, id, onBack }: { serverId: string; id: string | undefined; onBack: () => void }) {
  const access = useServerSettingsAccess(serverId)
  const section = findAppServerSection(access.perms, access.isOwner, id, useEventAccess(serverId)?.configure)
  const render = section && CONTENT[section.id]
  return (
    <KeyboardScreen style={styles.screen}>
      <UnsavedGuard onBack={onBack}>
        {(back) => (
          <>
            <View style={styles.header}>
              <IconButton icon="arrow-back" label="Voltar" onPress={back} />
              <Text accessibilityRole="header" style={styles.title}>
                {section?.label ?? 'Configurações do servidor'}
              </Text>
            </View>
            <SettingsBody ownList={section?.id === 'members'}>
              {render?.({ serverId, access })}
              {section ? null : <Text style={styles.empty}>Você não tem acesso a esta seção.</Text>}
            </SettingsBody>
          </>
        )}
      </UnsavedGuard>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: fontSize.md }
})
