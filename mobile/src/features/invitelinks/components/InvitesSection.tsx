import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { useInviteLinks } from '../hooks/useInviteLinks'
import { useSavedInviteName } from '../hooks/useInviteName'
import { ActiveInviteList } from './ActiveInviteList'
import { InviteNameEditor } from './InviteNameEditor'

function OwnLink({ serverId }: { serverId: string }) {
  const { saved, failed, setSaved, reload } = useSavedInviteName(serverId)
  if (failed) return <LoadFailed text="Não foi possível carregar o link próprio." onRetry={reload} />
  if (!saved) return <ActivityIndicator color={colors.textMuted} />
  return <InviteNameEditor serverId={serverId} saved={saved} onSaved={setSaved} />
}

function ActiveInvites({ serverId }: { serverId: string }) {
  const { links, failed, now, reload, revoke } = useInviteLinks(serverId, false)
  if (failed) return <LoadFailed text="Não foi possível carregar os convites." onRetry={reload} />
  if (!links) return <ActivityIndicator color={colors.textMuted} />
  if (links.length === 0) return <Text style={styles.empty}>Nenhum convite com validade ativo. Quem pode convidar cria um em Convidar pessoas.</Text>
  return <ActiveInviteList links={links} now={now} showCreator onRevoke={revoke} />
}

/** Configurações › Convites: o link próprio e os convites com validade de todo mundo. */
export function InvitesSection({ serverId }: { serverId: string }) {
  return (
    <View style={styles.section}>
      <SettingsBlock title="Link próprio" hint="Um link fácil de lembrar. O código de convite de hoje continua funcionando junto. Quem souber o nome entra no servidor, mesmo com o perfil privado.">
        <OwnLink key={serverId} serverId={serverId} />
      </SettingsBlock>
      <SettingsBlock title="Convites com validade" hint="Os links que vencem ou têm limite de usos, de qualquer pessoa do servidor.">
        <ActiveInvites key={serverId} serverId={serverId} />
      </SettingsBlock>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xxl },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
