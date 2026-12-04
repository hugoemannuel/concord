import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { deleteCategoryOverwrite, setCategoryOverwrite } from '../../api/categories'
import { deleteChannelOverwrite, setChannelOverwrite, type Channel, type ChannelCategory } from '../../api/channels'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { channelPermissionsCopy } from '../../lib/overwriteEditor'
import { Perm } from '../../lib/permissions'
import type { ServerAccess } from '../../lib/serverAccess'
import { useServersStore } from '../../store/serversStore'
import { OverwriteEditorScreen } from './OverwriteEditorScreen'
import { SyncNotice } from './SyncNotice'

export type PermissionsTarget = 'canal' | 'categoria'

const refresh = (serverId: string) => () => useServersStore.getState().loadChannels(serverId)

function ChannelPermissions({ serverId, channel, access, onBack }: { serverId: string; channel: Channel; access: ServerAccess; onBack: () => void }) {
  const { kind, title, privateHint } = channelPermissionsCopy(channel)
  return (
    <OverwriteEditorScreen
      serverId={serverId}
      access={access}
      title={title}
      kind={kind}
      privateLabel="Canal privado"
      privateHint={privateHint}
      errorMessage="Não foi possível mudar as permissões do canal."
      overwrites={channel.overwrites ?? undefined}
      myPerms={access.channelPerms(channel.id)}
      put={(o) => setChannelOverwrite(serverId, channel.id, o.target_type, o.target_id, o.allow, o.deny)}
      remove={(type, targetId) => deleteChannelOverwrite(serverId, channel.id, type, targetId)}
      refresh={refresh(serverId)}
      notice={<SyncNotice serverId={serverId} channelId={channel.id} canSync={access.can(Perm.MANAGE_CHANNELS) && access.can(Perm.MANAGE_ROLES)} />}
      onBack={onBack}
    />
  )
}

function CategoryPermissions({ serverId, category, access, onBack }: { serverId: string; category: ChannelCategory; access: ServerAccess; onBack: () => void }) {
  return (
    <OverwriteEditorScreen
      serverId={serverId}
      access={access}
      title={`Permissões de ${category.name}`}
      kind="category"
      privateLabel="Categoria privada"
      privateHint="Só os cargos e membros que você liberar abaixo veem esta categoria. Os canais vinculados, de texto e de voz, acompanham."
      errorMessage="Não foi possível mudar as permissões da categoria."
      overwrites={category.overwrites}
      myPerms={access.perms}
      put={(o) => setCategoryOverwrite(serverId, category.id, o.target_type, o.target_id, o.allow, o.deny)}
      remove={(type, targetId) => deleteCategoryOverwrite(serverId, category.id, type, targetId)}
      refresh={refresh(serverId)}
      onBack={onBack}
    />
  )
}

function Missing({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Permissões
        </Text>
      </View>
      <Text style={styles.empty}>Você não tem acesso a esta seção.</Text>
    </View>
  )
}

/** As permissões de um canal ou de uma categoria em tela cheia (o editor acompanha a lista ao vivo). */
export function PermissionsScreen({ serverId, target, id, onBack }: { serverId: string; target: string | undefined; id: string | undefined; onBack: () => void }) {
  const access = useServerSettingsAccess(serverId)
  const channel = useServersStore((s) => (target === 'canal' ? s.channelsByServer[serverId]?.find((c) => c.id === id) : undefined))
  const category = useServersStore((s) => (target === 'categoria' ? s.layoutByServer[serverId]?.categories.find((c) => c.id === id) : undefined))
  if (channel && access.canInChannel(channel.id, Perm.MANAGE_ROLES)) return <ChannelPermissions serverId={serverId} channel={channel} access={access} onBack={onBack} />
  if (category && access.can(Perm.MANAGE_ROLES)) return <CategoryPermissions serverId={serverId} category={category} access={access} onBack={onBack} />
  return <Missing onBack={onBack} />
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: fontSize.md, padding: spacing.lg }
})
