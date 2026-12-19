import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { findAppServerSection } from '../../lib/appServerSettings'
import { BansSection } from './BansSection'
import { MembersSection } from './MembersSection'
import { OverviewSection } from './OverviewSection'
import { RolesSection } from '../roles/RolesSection'
import { JoinRequestsSection } from '../../../joinrequests/components/JoinRequestsSection'
import { ServerReportsSection } from '../../../reports/components/ServerReportsSection'
import { AuditLogSection } from '../../../auditlog/components/AuditLogSection'
import { ExpressionManager } from '../../../expressions/components/ExpressionManager'
import { RankingVisibilitySection } from '../../../serverranking/components/RankingVisibilitySection'
import { SalinhasEmJogoSection } from '../../../salinhasEmJogo/components/SalinhasEmJogoSection'
import { useServersStore } from '../../store/serversStore'

function RankingSection({ serverId }: { serverId: string }) {
  const server = useServersStore((s) => s.servers.find((sv) => sv.id === serverId))
  return server ? <RankingVisibilitySection server={server} /> : null
}

/** Uma seção das configurações do servidor em tela cheia. Sem permissão (ou perdeu), avisa em vez de abrir. */
export function ServerSettingsSectionScreen({ serverId, id, onBack }: { serverId: string; id: string | undefined; onBack: () => void }) {
  const access = useServerSettingsAccess(serverId)
  const section = findAppServerSection(access.perms, access.isOwner, id)
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          {section?.label ?? 'Configurações do servidor'}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {section?.id === 'overview' ? <OverviewSection serverId={serverId} /> : null}
        {section?.id === 'emojis' ? <ExpressionManager kind="emoji" serverId={serverId} perms={access.perms} /> : null}
        {section?.id === 'stickers' ? <ExpressionManager kind="sticker" serverId={serverId} perms={access.perms} /> : null}
        {section?.id === 'roles' ? <RolesSection serverId={serverId} access={access} /> : null}
        {section?.id === 'members' ? <MembersSection serverId={serverId} access={access} /> : null}
        {section?.id === 'bans' ? <BansSection serverId={serverId} /> : null}
        {section?.id === 'join-requests' ? <JoinRequestsSection serverId={serverId} /> : null}
        {section?.id === 'reports' ? <ServerReportsSection serverId={serverId} /> : null}
        {section?.id === 'audit' ? <AuditLogSection serverId={serverId} /> : null}
        {section?.id === 'ranking' ? <RankingSection serverId={serverId} /> : null}
        {section?.id === 'salinhas-em-jogo' ? <SalinhasEmJogoSection serverId={serverId} /> : null}
        {section ? null : <Text style={styles.empty}>Você não tem acesso a esta seção.</Text>}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { padding: spacing.lg, gap: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fontSize.md }
})
